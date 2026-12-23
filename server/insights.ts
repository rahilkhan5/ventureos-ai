import type { Query, Row } from './db.js'
import { addDays, today } from './http.js'

export interface Risk { level: 'high' | 'medium'; title: string; detail: string; link: string }

/** Every figure here is calculated from stored records. No AI is involved. */
export async function overview(q: Query, b: Row) {
  const id = b.id, now = today(), month = now.slice(0, 7)
  const start = new Date(month + '-01T00:00:00Z')
  start.setUTCMonth(start.getUTCMonth() - 5)
  const months = Array.from({ length: 6 }, (_, i) => {
    const d = new Date(start); d.setUTCMonth(d.getUTCMonth() + i)
    return d.toISOString().slice(0, 7)
  })
  const sums = await q(
    `select to_char(date,'YYYY-MM') as month, type, sum(amount) as total from transactions
     where business_id = $1 and date >= $2 and date <= $3 group by 1, 2`, [id, months[0] + '-01', now])
  const at = (m: string, t: string) => sums.find((s) => s.month === m && s.type === t)?.total ?? 0
  const cashflow = months.map((m) => ({ month: m, income: at(m, 'income'), expense: at(m, 'expense') }))
  const [{ balance }] = await q(
    `select coalesce(sum(case when type='income' then amount else -amount end),0) as balance from transactions where business_id=$1 and date <= $2`, [id, now])
  const expenses = await q(
    `select category, sum(amount) as total from transactions where business_id=$1 and type='expense' and date >= $2 and date <= $3 group by 1 order by 2 desc limit 6`, [id, month + '-01', now])
  const pipeline = await q('select stage, count(*)::int as count, sum(value) as value from customers where business_id=$1 group by 1', [id])
  const [tasks] = await q(
    `select count(*)::int as total, count(*) filter (where t.status='done')::int as done,
      count(*) filter (where t.status<>'done' and t.due_date < $2 and p.status='active')::int as overdue
     from tasks t join projects p on p.id=t.project_id where t.business_id=$1`, [id, now])
  const upcoming = await q(
    `select t.id, t.title, t.priority, t.due_date, t.project_id, p.name as project from tasks t join projects p on p.id=t.project_id
     where t.business_id=$1 and t.status<>'done' and p.status='active' and t.due_date <= $2
     order by t.due_date, case t.priority when 'high' then 0 when 'medium' then 1 else 2 end limit 8`, [id, addDays(now, 7)])
  const followUps = await q(
    `select id, name, company, stage, next_follow_up from customers where business_id=$1 and stage not in ('won','lost') and next_follow_up <= $2 order by next_follow_up limit 8`, [id, addDays(now, 3)])
  const [unpaid] = await q(
    `select count(*)::int as count, coalesce(sum(total),0) as total, count(*) filter (where due_date < $2)::int as late,
      coalesce(sum(total) filter (where due_date < $2),0) as late_total from invoices where business_id=$1 and status='sent'`, [id, now])
  const [inq] = await q(`select count(*)::int as open from inquiries where business_id=$1 and status='open'`, [id])

  const cur = cashflow[5], risks: Risk[] = []
  const fmt = (n: number) => `${b.currency} ${Math.round(n).toLocaleString('en-US')}`
  if (balance < 0) risks.push({ level: 'high', title: 'Expenses are higher than all recorded income', detail: `Balance is ${fmt(balance)}.`, link: '/finance' })
  if (cur.expense > cur.income) risks.push({ level: cur.income ? 'medium' : 'high', title: 'This month is running at a loss', detail: `${fmt(cur.expense)} out, ${fmt(cur.income)} in.`, link: '/finance' })
  if (unpaid.late) risks.push({ level: 'high', title: `${unpaid.late} invoice${unpaid.late > 1 ? 's are' : ' is'} past due`, detail: `${fmt(unpaid.late_total)} not collected yet.`, link: '/finance?tab=invoices' })
  if (tasks.overdue) risks.push({ level: tasks.overdue > 3 ? 'high' : 'medium', title: `${tasks.overdue} overdue task${tasks.overdue > 1 ? 's' : ''}`, detail: 'Finish them or move the dates.', link: '/work' })
  const lateFollow = followUps.filter((f) => f.next_follow_up < now).length
  if (lateFollow) risks.push({ level: 'medium', title: `${lateFollow} missed follow-up${lateFollow > 1 ? 's' : ''}`, detail: 'These leads are waiting to hear from you.', link: '/crm' })
  if (inq.open) risks.push({ level: 'medium', title: `${inq.open} unanswered inquir${inq.open > 1 ? 'ies' : 'y'}`, detail: 'Reply before the lead goes cold.', link: '/crm?tab=inquiries' })
  return { today: now, balance, month: { income: cur.income, expense: cur.expense, profit: cur.income - cur.expense }, cashflow, expenses, pipeline, tasks, upcoming, followUps, unpaid, openInquiries: inq.open, risks }
}

export async function snapshot(q: Query, b: Row) {
  const o = await overview(q, b)
  const list = (sql: string) => q(sql, [b.id])
  return {
    business: { name: b.name, category: b.category, description: b.description, currency: b.currency },
    metrics: o,
    customers: await list('select id,name,company,stage,value,next_follow_up,notes from customers where business_id=$1 order by created_at desc limit 40'),
    open_inquiries: await list(`select customer_id,message from inquiries where business_id=$1 and status='open' limit 15`),
    projects: await list('select id,name,status,deadline,customer_id from projects where business_id=$1 order by created_at desc limit 25'),
    open_tasks: await list(`select id,title,status,priority,due_date,project_id from tasks where business_id=$1 and status<>'done' order by due_date nulls last limit 50`),
    recent_transactions: await list('select type,amount,category,description,date from transactions where business_id=$1 order by date desc limit 25'),
    unpaid_invoices: await list(`select number,total,status,due_date,customer_id from invoices where business_id=$1 and status<>'paid' limit 20`),
    campaigns: await list('select id,name,goal,channel,status from campaigns where business_id=$1 limit 15'),
  }
}
