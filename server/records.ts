import { z } from 'zod'
import { HttpError, today } from './http.js'
import type { Query, Row } from './db.js'

const text = (max = 200) => z.string().trim().max(max)
const name = text().min(1, 'is required')
const date = z.iso.date()
const optDate = z.preprocess((v) => (v === '' ? null : v), date.nullable().optional())
const money = z.coerce.number().min(0).max(999_999_999)
const ref = z.preprocess((v) => (v === '' ? null : v), z.uuid().nullable().optional())

export const schemas = {
  customers: z.object({
    name, email: z.union([z.literal(''), z.email()]).optional(), phone: text(40).optional(), company: text().optional(),
    stage: z.enum(['lead', 'contacted', 'proposal', 'won', 'lost']).optional(), value: money.optional(),
    source: text().optional(), notes: text(4000).optional(), next_follow_up: optDate,
  }),
  inquiries: z.object({ customer_id: z.uuid(), message: text(4000).min(1), reply: text(4000).optional(), status: z.enum(['open', 'replied']).optional() }),
  projects: z.object({ name, description: text(4000).optional(), customer_id: ref, status: z.enum(['active', 'on_hold', 'completed']).optional(), deadline: optDate }),
  tasks: z.object({
    project_id: z.uuid(), title: name, status: z.enum(['todo', 'doing', 'done']).optional(),
    priority: z.enum(['low', 'medium', 'high']).optional(), due_date: optDate, is_milestone: z.boolean().optional(),
  }),
  transactions: z.object({
    type: z.enum(['income', 'expense']), amount: z.coerce.number().min(0.01).max(999_999_999),
    category: text(80).optional(), description: text(500).optional(), date, customer_id: ref, project_id: ref,
  }),
  campaigns: z.object({
    name, goal: text(1000).optional(), channel: text(60).optional(), budget: money.optional(),
    status: z.enum(['planned', 'active', 'completed']).optional(), start_date: optDate, end_date: optDate,
  }),
  posts: z.object({
    title: name, body: text(6000).optional(), channel: text(60).optional(), status: z.enum(['draft', 'scheduled', 'published']).optional(),
    scheduled_for: optDate, campaign_id: ref, ai_generated: z.boolean().optional(),
  }),
}
export type Table = keyof typeof schemas
export const isTable = (t: string): t is Table => Object.hasOwn(schemas, t)

export const invoiceSchema = z.object({
  customer_id: ref, project_id: ref, issue_date: date, due_date: optDate,
  items: z.array(z.object({ description: name, quantity: z.coerce.number().positive().max(100_000), rate: money })).min(1, 'add at least one line').max(50),
})

const parents: Record<string, string> = { customer_id: 'customers', project_id: 'projects', campaign_id: 'campaigns' }
/** A foreign key proves that a row exists, not that it belongs to this business. */
async function checkOwnership(q: Query, businessId: string, data: Row) {
  for (const [key, table] of Object.entries(parents)) {
    if (!data[key]) continue
    const found = await q(`select 1 from ${table} where id = $1 and business_id = $2`, [data[key], businessId])
    if (!found.length) throw new HttpError(400, `The selected ${key.replace('_id', '')} was not found.`)
  }
}

export async function insert(q: Query, table: Table, businessId: string, input: unknown): Promise<Row> {
  const data = schemas[table].parse(input) as Row
  await checkOwnership(q, businessId, data)
  const keys = Object.keys(data).filter((k) => data[k] !== undefined)
  const [row] = await q(
    `insert into ${table} (business_id, ${keys.join(', ')}) values ($1, ${keys.map((_, i) => `$${i + 2}`).join(', ')}) returning *`,
    [businessId, ...keys.map((k) => data[k])])
  return row
}

export async function update(q: Query, table: Table, businessId: string, id: string, input: unknown): Promise<Row> {
  const data = schemas[table].partial().parse(input) as Row
  await checkOwnership(q, businessId, data)
  const keys = Object.keys(data).filter((k) => data[k] !== undefined)
  if (!keys.length) throw new HttpError(400, 'Nothing to update.')
  const [row] = await q(
    `update ${table} set ${keys.map((k, i) => `${k} = $${i + 3}`).join(', ')} where id = $1 and business_id = $2 returning *`,
    [id, businessId, ...keys.map((k) => data[k])])
  if (!row) throw new HttpError(404, 'That record no longer exists.')
  return row
}

export async function createInvoice(q: Query, businessId: string, input: unknown): Promise<Row> {
  const d = invoiceSchema.parse(input)
  await checkOwnership(q, businessId, d)
  const total = Math.round(d.items.reduce((s, i) => s + i.quantity * i.rate, 0) * 100) / 100
  if (total <= 0) throw new HttpError(400, 'The invoice total must be more than zero.')
  // Lock the business row so two requests cannot take the same number.
  await q('select id from businesses where id = $1 for update', [businessId])
  const [{ n }] = await q(`select coalesce(max(substring(number from 5)::int), 0) + 1 as n from invoices where business_id = $1`, [businessId])
  const [row] = await q(
    `insert into invoices (business_id, customer_id, project_id, number, items, total, issue_date, due_date)
     values ($1,$2,$3,$4,$5,$6,$7,$8) returning *`,
    [businessId, d.customer_id ?? null, d.project_id ?? null, `INV-${String(n).padStart(4, '0')}`, JSON.stringify(d.items), total, d.issue_date, d.due_date ?? null])
  return row
}

/** Marking an invoice as paid records the income once. Undoing it removes that income. */
export async function setInvoiceStatus(q: Query, businessId: string, id: string, status: 'draft' | 'sent' | 'paid') {
  const [inv] = await q('select * from invoices where id = $1 and business_id = $2 for update', [id, businessId])
  if (!inv) throw new HttpError(404, 'That invoice no longer exists.')
  if (status === 'paid') {
    await q(
      `insert into transactions (business_id, customer_id, project_id, invoice_id, type, amount, category, description, date)
       values ($1,$2,$3,$4,'income',$5,'Invoice',$6,$7) on conflict (invoice_id) do nothing`,
      [businessId, inv.customer_id, inv.project_id, id, inv.total, `Payment for ${inv.number}`, today()])
  } else await q('delete from transactions where invoice_id = $1 and business_id = $2', [id, businessId])
  const [row] = await q('update invoices set status = $3 where id = $1 and business_id = $2 returning *', [id, businessId, status])
  return row
}
