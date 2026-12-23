import type { Query } from './db.js'
import { addDays, today } from './http.js'
import { createInvoice, insert, setInvoiceStatus } from './records.js'

/** Fictional sample records so a new account has something to explore. */
export async function loadDemo(q: Query, b: string) {
  const t = today(), d = (n: number) => addDays(t, n)
  const customer = (name: string, company: string, stage: string, value: number, follow: number | null, source: string, notes: string) =>
    insert(q, 'customers', b, { name, company, stage, value, source, notes, email: `${name.split(' ')[0].toLowerCase()}@example.com`, next_follow_up: follow === null ? null : d(follow) })
  const ayesha = await customer('Ayesha Demo', 'Noor Boutique', 'won', 180000, null, 'Referral', 'Online store project. Prefers WhatsApp.')
  const bilal = await customer('Bilal Demo', 'Karachi Eats', 'proposal', 240000, -2, 'Instagram', 'Waiting on a revised quote for the ordering site.')
  const sana = await customer('Sana Demo', 'FitHub Studio', 'contacted', 95000, 1, 'LinkedIn', 'Wants class booking.')
  await customer('Omar Demo', 'Omar Traders', 'lead', 60000, 3, 'Website', 'Asked about a catalogue site.')
  await customer('Hina Demo', 'BrightKids Academy', 'lost', 120000, null, 'Referral', 'Budget moved to next year.')
  await insert(q, 'inquiries', b, { customer_id: bilal.id, message: 'Hi, can the ordering site support cash on delivery? And when could you start?' })
  await insert(q, 'inquiries', b, { customer_id: sana.id, message: 'Do you offer monthly maintenance after launch?' })
  const store = await insert(q, 'projects', b, { name: 'Noor Boutique online store', description: 'Design and build a small clothing store.', customer_id: ayesha.id, deadline: d(18) })
  const own = await insert(q, 'projects', b, { name: 'Portfolio refresh', description: 'Three new case studies.', deadline: d(30) })
  const task = (p: string, title: string, status: string, priority: string, due: number, is_milestone = false) => insert(q, 'tasks', b, { project_id: p, title, status, priority, due_date: d(due), is_milestone })
  await task(store.id, 'Collect product photos', 'done', 'high', -8)
  await task(store.id, 'Home and product page design', 'done', 'high', -4)
  await task(store.id, 'Design approved by client', 'done', 'high', -3, true)
  await task(store.id, 'Build cart and checkout', 'doing', 'high', -1)
  await task(store.id, 'Add delivery zones', 'todo', 'medium', 4)
  await task(store.id, 'Test on mobile', 'todo', 'high', 10)
  await task(store.id, 'Store goes live', 'todo', 'high', 18, true)
  await task(own.id, 'Write Noor Boutique case study', 'todo', 'medium', 6)
  await task(own.id, 'Update services page', 'todo', 'low', 14)
  const money = (type: string, amount: number, category: string, description: string, ago: number) => insert(q, 'transactions', b, { type, amount, category, description, date: d(-ago) })
  for (const [i, inc] of [85000, 110000, 96000, 142000, 128000].entries()) {
    const ago = (5 - i) * 30
    await money('income', inc, 'Services', 'Client work', ago)
    await money('expense', 22000 + i * 3500, 'Software', 'Tools and hosting', ago - 1)
    await money('expense', 18000 + i * 2000, 'Workspace', 'Co-working desk', ago - 2)
  }
  await money('income', 65000, 'Services', 'Advance payment', 0)
  await money('expense', 14500, 'Marketing', 'Instagram ads', 0)
  await money('expense', 9000, 'Software', 'Design tools', 0)
  const paid = await createInvoice(q, b, { customer_id: ayesha.id, project_id: store.id, issue_date: d(-20), due_date: d(-6), items: [{ description: 'Store design', quantity: 1, rate: 70000 }] })
  await setInvoiceStatus(q, b, paid.id, 'paid')
  const late = await createInvoice(q, b, { customer_id: ayesha.id, project_id: store.id, issue_date: d(-15), due_date: d(-3), items: [{ description: 'Development, first half', quantity: 1, rate: 55000 }] })
  await setInvoiceStatus(q, b, late.id, 'sent')
  const c = await insert(q, 'campaigns', b, { name: 'New client drive', goal: 'Get 5 qualified leads from small shops', channel: 'Instagram', budget: 25000, status: 'active', start_date: d(-5), end_date: d(25) })
  await insert(q, 'posts', b, { title: 'Before and after: Noor Boutique', body: 'A small clothing shop, now open around the clock. Here is what changed on the product page.', channel: 'Instagram', status: 'scheduled', scheduled_for: d(2), campaign_id: c.id })
  await insert(q, 'posts', b, { title: '3 signs your shop needs a website', body: 'You answer the same price question ten times a day. You lose orders at night. Your catalogue lives in your gallery.', channel: 'LinkedIn', status: 'draft' })
}
