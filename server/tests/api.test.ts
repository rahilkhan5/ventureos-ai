import request from 'supertest'
import { beforeAll, describe, expect, it } from 'vitest'
import { setGenerate } from '../ai.js'
import { app } from '../app.js'
import { embedded, getDb, setDb } from '../db.js'
import { addDays, today } from '../http.js'

const api = request(app)
let calls: { name: string; args: any }[] = []
const other: Record<string, string> = {}

beforeAll(async () => {
  delete process.env.VITE_SUPABASE_URL
  delete process.env.DATABASE_URL
  setDb(await embedded())
  setGenerate(async () => ({ text: '', calls }))
  const db = await getDb()
  const [b] = await db.query(`insert into businesses (user_id,name,category) values ('someone-else','Other','startup') returning id`)
  other.business = b.id
  other.customer = (await db.query(`insert into customers (business_id,name) values ($1,'Secret') returning id`, [b.id]))[0].id
}, 60_000)

const say = async (c: typeof calls) => {
  calls = [{ name: 'reply', args: { agent: 'operations', message: 'Ready.', assumptions: [] } }, ...c]
  expect((await api.post('/api/ai/chat').send({ message: 'go' })).status).toBe(201)
  return (await api.get('/api/ai/messages')).body.at(-1)
}

describe('api', () => {
  it('requires onboarding, then loads demo data once', async () => {
    expect((await api.get('/api/customers')).status).toBe(409)
    const r = await api.post('/api/business').send({ name: 'Test', category: 'freelancer', demo: true })
    expect(r.status).toBe(201)
    expect((await api.post('/api/business').send({ name: 'Again', category: 'startup' })).status).toBe(409)
    expect((await api.get('/api/customers')).body).toHaveLength(5)
  })
  it('calculates the overview from records', async () => {
    const o = (await api.get('/api/overview')).body
    expect(o.cashflow).toHaveLength(6)
    expect(o.month.profit).toBe(o.month.income - o.month.expense)
    expect(o.unpaid.late).toBe(1)
    expect(o.tasks.overdue).toBe(1)
    expect(o.risks.length).toBeGreaterThan(2)
  })
  it('never exposes or links records of another business', async () => {
    expect((await api.get('/api/customers')).body.some((c: any) => c.name === 'Secret')).toBe(false)
    expect((await api.patch(`/api/customers/${other.customer}`).send({ name: 'x' })).status).toBe(404)
    expect((await api.delete(`/api/customers/${other.customer}`)).status).toBe(404)
    expect((await api.post('/api/projects').send({ name: 'x', customer_id: other.customer })).status).toBe(400)
  })
  it('rejects bad input', async () => {
    expect((await api.post('/api/customers').send({ name: '  ' })).status).toBe(400)
    expect((await api.post('/api/transactions').send({ type: 'expense', amount: -5, date: today() })).status).toBe(400)
    expect((await api.post('/api/transactions').send({ type: 'expense', amount: 5, date: '2026-02-31' })).status).toBe(400)
    expect((await api.patch('/api/customers/nope').send({ name: 'x' })).status).toBe(400)
    expect((await api.get('/api/ai_usage')).status).toBe(404)
    expect((await api.get('/api/constructor')).status).toBe(404)
    expect((await api.post('/api/customers').set('Content-Type', 'application/json').send('{')).status).toBe(400)
  })
  it('records invoice income once and reverses it', async () => {
    const inv = (await api.post('/api/invoices').send({ issue_date: today(), items: [{ description: 'Work', quantity: 2, rate: 1500.5 }] })).body
    expect(inv.number).toBe('INV-0003')
    expect(inv.total).toBe(3001)
    const count = async () => (await api.get('/api/transactions')).body.filter((t: any) => t.invoice_id === inv.id)
    await api.patch(`/api/invoices/${inv.id}`).send({ status: 'paid' })
    await api.patch(`/api/invoices/${inv.id}`).send({ status: 'paid' })
    const rows = await count()
    expect(rows).toHaveLength(1)
    expect((await api.delete(`/api/transactions/${rows[0].id}`)).status).toBe(409)
    expect((await api.delete(`/api/invoices/${inv.id}`)).status).toBe(409)
    await api.patch(`/api/invoices/${inv.id}`).send({ status: 'sent' })
    expect(await count()).toHaveLength(0)
    expect((await api.delete(`/api/invoices/${inv.id}`)).status).toBe(204)
  })
  it('runs an AI action only after confirmation, and only once', async () => {
    const list = async () => (await api.get('/api/transactions')).body.filter((t: any) => t.description === 'AI test')
    const m = await say([{ name: 'record_transaction', args: { type: 'expense', amount: 5000, category: 'Office', description: 'AI test', date: today() } }])
    expect(m.actions).toHaveLength(1)
    expect(await list()).toHaveLength(0)
    const url = `/api/ai/actions/${m.actions[0].id}/confirm`
    const both = await Promise.all([api.post(url), api.post(url)])
    expect(both.map((r) => r.status).sort()).toEqual([200, 409])
    expect(await list()).toHaveLength(1)
  })
  it('creates a project with tasks, and rolls back when part of it fails', async () => {
    const tasks = [{ title: 'Plan', priority: 'high', due_date: addDays(today(), 3), is_milestone: true }]
    const ok = await say([{ name: 'create_project', args: { name: 'AI site', tasks } }])
    const r = await api.post(`/api/ai/actions/${ok.actions[0].id}/confirm`)
    expect(r.body.link).toMatch(/^\/work\//)
    const bad = await say([{ name: 'create_project', args: { name: 'Stolen link', customer_id: other.customer, tasks } }])
    expect((await api.post(`/api/ai/actions/${bad.actions[0].id}/confirm`)).status).toBe(400)
    expect((await api.get('/api/ai/messages')).body.at(-1).actions[0].status).toBe('pending')
  })
  it('drops invalid or unknown AI actions, and respects reject', async () => {
    const m = await say([{ name: 'delete_everything', args: {} }, { name: 'record_transaction', args: { amount: 'lots' } }])
    expect(m.actions).toHaveLength(0)
    const r = await say([{ name: 'add_customer', args: { name: 'Rejected Person' } }])
    await api.post(`/api/ai/actions/${r.actions[0].id}/reject`)
    expect((await api.get('/api/customers')).body.some((c: any) => c.name === 'Rejected Person')).toBe(false)
  })
  it('refuses to run without sign in settings in production', async () => {
    process.env.VERCEL = '1'
    expect((await api.get('/api/me')).status).toBe(503)
    delete process.env.VERCEL
  })
})
