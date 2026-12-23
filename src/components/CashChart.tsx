import { Bar, BarChart, CartesianGrid, Legend, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { monthName, useMoney } from '@/lib/format'

const compact = (n: number) => Intl.NumberFormat('en', { notation: 'compact' }).format(n)
export function CashChart({ data }: { data: { month: string; income: number; expense: number }[] }) {
  const money = useMoney()
  if (!data.some((d) => d.income || d.expense)) return <p className="py-8 text-sm text-muted-foreground">Record income or an expense to see your cash flow here.</p>
  return (
    <div className="h-56" role="img" aria-label={'Income and expenses by month. ' + data.map((d) => `${monthName(d.month)}: income ${money(d.income)}, expenses ${money(d.expense)}`).join('. ')}>
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} barGap={2} margin={{ left: 0, right: 0, top: 4, bottom: 0 }}>
          <CartesianGrid vertical={false} stroke="rgb(255 255 255 / 8%)" />
          <XAxis dataKey="month" tickFormatter={monthName} tickLine={false} axisLine={false} tick={{ fill: '#a9a9b2', fontSize: 12 }} />
          <YAxis tickFormatter={compact} width={42} tickLine={false} axisLine={false} tick={{ fill: '#a9a9b2', fontSize: 12 }} />
          <Tooltip cursor={{ fill: 'rgb(255 255 255 / 5%)' }} formatter={(v) => money(Number(v))} labelFormatter={(m) => monthName(String(m))} contentStyle={{ background: '#29292c', border: '1px solid rgb(255 255 255 / 14%)', borderRadius: 8 }} itemStyle={{ color: '#f3f3f5' }} />
          <Legend itemSorter={null} iconType="circle" iconSize={8} formatter={(v) => <span style={{ color: '#d5d5da', fontSize: 13 }}>{v}</span>} />
          <Bar dataKey="income" name="Income" fill="#4caf50" radius={[4, 4, 0, 0]} maxBarSize={26} />
          <Bar dataKey="expense" name="Expenses" fill="#ffb74d" radius={[4, 4, 0, 0]} maxBarSize={26} />
        </BarChart>
      </ResponsiveContainer>
    </div>
  )
}
