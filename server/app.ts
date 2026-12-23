import express from 'express'
import { z } from 'zod'
import { actions, draft, drafts, think, type Draft } from './ai.js'
import { getDb } from './db.js'
import { loadDemo } from './demo.js'
import { auth, biz, business, HttpError, onError } from './http.js'
import { overview, snapshot } from './insights.js'
import { createInvoice, insert, isTable, setInvoiceStatus, update } from './records.js'

export const app = express()
app.disable('x-powered-by')
app.use(express.json({ limit: '200kb' }))
app.get('/api/health', (_req, res) => { res.json({ ok: true, ai: Boolean(process.env.GEMINI_API_KEY) }) })
app.use('/api', auth)

app.get('/api/me', async (_req, res) => {
  const [b] = await (await getDb()).query('select * from businesses where user_id=$1', [res.locals.userId])
  res.json({ business: b ?? null })
})
const profile = z.object({
  name: z.string().trim().min(1, 'is required').max(120), category: z.enum(['student', 'freelancer', 'startup', 'small_business']),
  description: z.string().trim().max(1000).default(''), currency: z.string().regex(/^[A-Z]{3}$/).default('PKR'),
})
app.post('/api/business', async (req, res) => {
  const p = profile.extend({ demo: z.boolean().default(false) }).parse(req.body)
  const row = await (await getDb()).tx(async (q) => {
    const [b] = await q('insert into businesses (user_id,name,category,description,currency) values ($1,$2,$3,$4,$5) returning *', [res.locals.userId, p.name, p.category, p.description, p.currency])
    if (p.demo) await loadDemo(q, b.id)
    return b
  })
  res.status(201).json(row)
})

app.use('/api', business)
app.patch('/api/business', async (req, res) => {
  const p = profile.parse(req.body)
  const [b] = await (await getDb()).query('update businesses set name=$2,category=$3,description=$4,currency=$5 where id=$1 returning *', [biz(res).id, p.name, p.category, p.description, p.currency])
  res.json(b)
})
app.get('/api/overview', async (_req, res) => { res.json(await overview((await getDb()).query, biz(res))) })

const uuid = (v: unknown) => z.uuid('is not a valid id').parse(v)
const invoiceStatus = z.object({ status: z.enum(['draft', 'sent', 'paid']) })
app.get('/api/invoices', async (_req, res) => { res.json(await (await getDb()).query('select * from invoices where business_id=$1 order by created_at desc limit 500', [biz(res).id])) })
app.post('/api/invoices', async (req, res) => { res.status(201).json(await (await getDb()).tx((q) => createInvoice(q, biz(res).id, req.body))) })
app.patch('/api/invoices/:id', async (req, res) => {
  const { status } = invoiceStatus.parse(req.body)
  res.json(await (await getDb()).tx((q) => setInvoiceStatus(q, biz(res).id, uuid(req.params.id), status)))
})
app.get('/api/plans', async (_req, res) => { res.json(await (await getDb()).query('select * from plans where business_id=$1 order by created_at desc limit 100', [biz(res).id])) })

async function limit(id: string) {
  const db = await getDb()
  const [{ n }] = await db.query(`select count(*)::int as n from ai_usage where business_id=$1 and created_at > now() - interval '1 hour'`, [id])
  if (n >= 60) throw new HttpError(429, 'You reached 60 AI requests this hour. Try again later.')
  await db.query('insert into ai_usage (business_id) values ($1)', [id])
}
app.get('/api/ai/messages', async (_req, res) => {
  const db = await getDb(), id = biz(res).id
  const messages = (await db.query('select * from ai_messages where business_id=$1 order by seq desc limit 60', [id])).reverse()
  const acts = await db.query('select id,message_id,type,payload,status from ai_actions where business_id=$1 and message_id = any($2::uuid[]) order by created_at', [id, messages.map((m) => m.id)])
  res.json(messages.map((m) => ({ ...m, actions: acts.filter((a) => a.message_id === m.id) })))
})
app.delete('/api/ai/messages', async (_req, res) => { await (await getDb()).query('delete from ai_messages where business_id=$1', [biz(res).id]); res.status(204).end() })
app.post('/api/ai/chat', async (req, res) => {
  const { message, agent } = z.object({ message: z.string().trim().min(1, 'is empty').max(4000), agent: z.enum(['business', 'operations', 'finance_growth']).optional() }).parse(req.body)
  const db = await getDb(), b = biz(res)
  await limit(b.id)
  const history = (await db.query<{ role: string; content: string }>('select role,content from ai_messages where business_id=$1 order by seq desc limit 10', [b.id])).reverse()
  const out = await think(await snapshot(db.query, b), history, message, agent)
  await db.tx(async (q) => {
    await q(`insert into ai_messages (business_id,role,content) values ($1,'user',$2)`, [b.id, message])
    const [m] = await q(`insert into ai_messages (business_id,role,agent,content,assumptions) values ($1,'assistant',$2,$3,$4) returning id`, [b.id, out.agent, out.content, JSON.stringify(out.assumptions)])
    for (const p of out.proposals) await q('insert into ai_actions (business_id,message_id,type,payload) values ($1,$2,$3,$4)', [b.id, m.id, p.type, JSON.stringify(p.payload)])
  })
  res.status(201).json({ ok: true })
})
app.post('/api/ai/actions/:id/:decision', async (req, res) => {
  const decision = z.enum(['confirm', 'reject']).parse(req.params.decision)
  const link = await (await getDb()).tx(async (q) => {
    // Claiming the row first means a double click cannot run the action twice.
    const [a] = await q(`update ai_actions set status=$3 where id=$1 and business_id=$2 and status='pending' returning *`, [uuid(req.params.id), biz(res).id, decision === 'confirm' ? 'done' : 'rejected'])
    if (!a) throw new HttpError(409, 'This action was already handled.')
    if (decision === 'reject') return null
    const action = actions[a.type]
    return action.run(q, biz(res).id, action.schema.parse(a.payload))
  })
  res.json({ link })
})
app.post('/api/ai/draft/:kind', async (req, res) => {
  const kind = req.params.kind
  if (!Object.hasOwn(drafts, kind)) throw new HttpError(404, 'Unknown AI tool.')
  const input = drafts[kind as Draft].input.parse(req.body ?? {})
  const db = await getDb(), b = biz(res)
  await limit(b.id)
  const { result } = await draft(kind as Draft, await snapshot(db.query, b), input)
  if (kind === 'business_plan') {
    const idea = (input as { idea: string }).idea
    const [row] = await db.query('insert into plans (business_id,title,idea,content) values ($1,$2,$3,$4) returning *', [b.id, idea.slice(0, 80), idea, JSON.stringify(result)])
    return void res.status(201).json(row)
  }
  res.json(result)
})

app.param('table', (_req, _res, next, t) => { next(isTable(t) ? undefined : new HttpError(404, 'Not found.')) })
app.get('/api/:table', async (req, res) => { res.json(await (await getDb()).query(`select * from ${req.params.table} where business_id=$1 order by created_at desc limit 500`, [biz(res).id])) })
app.post('/api/:table', async (req, res) => { res.status(201).json(await insert((await getDb()).query, req.params.table as any, biz(res).id, req.body)) })
app.patch('/api/:table/:id', async (req, res) => {
  const { table } = req.params
  const id = uuid(req.params.id), db = await getDb()
  if (table === 'transactions') await notFromInvoice(id, biz(res).id)
  res.json(await update(db.query, table as any, biz(res).id, id, req.body))
})
async function notFromInvoice(id: string, b: string) {
  const [t] = await (await getDb()).query('select invoice_id from transactions where id=$1 and business_id=$2', [id, b])
  if (t?.invoice_id) throw new HttpError(409, 'This income comes from a paid invoice. Change the invoice status instead.')
}
app.delete('/api/:kind/:id', async (req, res) => {
  const { kind } = req.params
  if (!isTable(kind) && kind !== 'plans' && kind !== 'invoices') throw new HttpError(404, 'Not found.')
  const id = uuid(req.params.id), db = await getDb(), b = biz(res).id
  if (kind === 'transactions') await notFromInvoice(id, b)
  await db.tx(async (q) => {
    if (kind === 'invoices') {
      const [i] = await q('select status from invoices where id=$1 and business_id=$2', [id, b])
      if (i?.status === 'paid') throw new HttpError(409, 'Paid invoices cannot be deleted. Mark it as sent first.')
    }
    const gone = await q(`delete from ${kind} where id=$1 and business_id=$2 returning id`, [id, b])
    if (!gone.length) throw new HttpError(404, 'That record no longer exists.')
  })
  res.status(204).end()
})
app.use('/api', () => { throw new HttpError(404, 'Not found.') })
app.use(onError)
