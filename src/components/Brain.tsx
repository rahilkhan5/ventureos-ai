import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { ArrowUp, Check, Sparkles, X } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { NativeSelect, NativeSelectOption } from '@/components/ui/native-select'
import { api, useRefresh, type Rec } from '@/lib/api'
import { day, label, useMoney } from '@/lib/format'
import { Assumptions, DeleteButton, Pill } from './kit'

const agentNames: Record<string, string> = { business: 'Business Agent', operations: 'Operations Agent', finance_growth: 'Finance & Growth Agent' }
const examples = [
  'Create a business plan for my clothing store',
  'Create a website development project with tasks and deadlines',
  'Record an expense of 5,000 for office supplies',
  'Analyze my business performance this month',
]
const titles: Record<string, string> = {
  create_business_plan: 'Save business plan', add_customer: 'Add customer', schedule_follow_up: 'Schedule follow-up', create_project: 'Create project', add_task: 'Add task',
  complete_task: 'Mark task as done', record_transaction: 'Record in Finance', create_invoice: 'Create draft invoice', create_campaign: 'Create campaign', create_post: 'Save post',
}

function Details({ type, p }: { type: string; p: Record<string, any> }) {
  const money = useMoney()
  const show = (k: string, v: any) => ['amount', 'value', 'budget'].includes(k) ? money(v) : /^\d{4}-\d{2}-\d{2}$/.test(v) ? day(v) : String(v)
  const rows = Object.entries(p).filter(([k, v]) => !k.endsWith('_id') && typeof v !== 'object' && v !== '')
  return (
    <div className="text-sm">
      <dl className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-1">
        {rows.map(([k, v]) => <div key={k} className="contents"><dt className="text-muted-foreground">{label(k)}</dt><dd className="min-w-0 break-words whitespace-pre-wrap">{show(k, v)}</dd></div>)}
      </dl>
      {type === 'create_business_plan' && <p className="mt-2">{p.content.summary}</p>}
      {Array.isArray(p.tasks) && <ul className="mt-2 space-y-1 border-t pt-2">{p.tasks.map((t: any, i: number) => <li key={i} className="flex justify-between gap-3"><span>{t.title}{t.is_milestone && <span className="text-info"> (milestone)</span>}</span><span className="num shrink-0 text-muted-foreground">{day(t.due_date)}</span></li>)}</ul>}
      {Array.isArray(p.items) && <ul className="mt-2 space-y-1 border-t pt-2">{p.items.map((t: any, i: number) => <li key={i} className="flex justify-between gap-3"><span>{t.quantity} x {t.description}</span><span className="num shrink-0">{money(t.quantity * t.rate)}</span></li>)}</ul>}
    </div>
  )
}

function ActionCard({ a }: { a: Rec }) {
  const qc = useQueryClient(), refresh = useRefresh()
  const [link, setLink] = useState<string | null>(null)
  const act = useMutation({
    mutationFn: (d: string) => api<{ link: string | null }>(`/ai/actions/${a.id}/${d}`, 'POST'),
    onSuccess: async (r) => { setLink(r.link); await Promise.all([qc.invalidateQueries({ queryKey: ['brain'] }), refresh()]) },
    onError: (e) => { toast.error(e.message); void qc.invalidateQueries({ queryKey: ['brain'] }) },
  })
  return (
    <div className="rounded-xl border bg-card p-3">
      <div className="mb-2 flex items-center justify-between gap-2">
        <p className="font-medium">{titles[a.type] ?? label(a.type)}</p>
        {a.status === 'done' ? <Pill tone="ok"><Check className="size-3" />Saved</Pill> : a.status === 'rejected' ? <Pill>Dismissed</Pill> : <Pill tone="warn">Needs your OK</Pill>}
      </div>
      <Details type={a.type} p={a.payload} />
      {a.status === 'pending' && (
        <div className="mt-3 flex gap-2">
          <Button size="lg" disabled={act.isPending} onClick={() => act.mutate('confirm')}>{act.isPending ? 'Working' : 'Confirm'}</Button>
          <Button size="lg" variant="outline" disabled={act.isPending} onClick={() => act.mutate('reject')}>Dismiss</Button>
        </div>
      )}
      {link && <Link to={link} className="mt-2 inline-block text-sm text-info underline underline-offset-4">Open it</Link>}
    </div>
  )
}

export function Brain({ onClose, seed }: { onClose: () => void; seed: { text: string; n: number } }) {
  const qc = useQueryClient()
  const q = useQuery<Rec[]>({ queryKey: ['brain'], queryFn: () => api('/ai/messages') })
  const [text, setText] = useState(seed.text)
  const [agent, setAgent] = useState('')
  const input = useRef<HTMLTextAreaElement>(null), end = useRef<HTMLDivElement>(null)
  const send = useMutation({
    mutationFn: (message: string) => api('/ai/chat', 'POST', { message, ...(agent ? { agent } : {}) }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['brain'] }),
    onError: (e, message) => { toast.error(e.message); setText((t) => t || message) },
  })
  const clear = useMutation({ mutationFn: () => api('/ai/messages', 'DELETE'), onSuccess: () => qc.invalidateQueries({ queryKey: ['brain'] }), onError: (e) => { toast.error(e.message) } })
  useEffect(() => { if (seed.text) setText(seed.text); input.current?.focus() }, [seed])
  useEffect(() => { end.current?.scrollIntoView({ block: 'end' }) }, [q.data, send.isPending])
  const go = (m: string) => { if (!m.trim() || send.isPending) return; setText(''); send.mutate(m.trim()) }

  return (
    <aside aria-label="Venture AI Brain" onKeyDown={(e) => { if (e.key === 'Escape') onClose() }}
      className="fixed inset-0 z-40 flex flex-col bg-sidebar lg:sticky lg:top-0 lg:h-dvh lg:w-[380px] lg:shrink-0 lg:border-l">
      <div className="flex items-center justify-between border-b px-4 py-3">
        <h2 className="flex items-center gap-2 font-semibold"><span className="ai-fill grid size-7 place-items-center rounded-lg"><Sparkles className="size-4" /></span>AI Brain</h2>
        <div className="flex items-center gap-1">
          {!!q.data?.length && <DeleteButton name="this conversation" busy={clear.isPending} onDelete={() => clear.mutate()} />}
          <Button variant="ghost" size="icon" aria-label="Close AI Brain" onClick={onClose}><X /></Button>
        </div>
      </div>
      <div className="flex-1 space-y-4 overflow-y-auto p-4" aria-live="polite">
        {q.error && <p className="text-sm text-bad">{q.error.message}</p>}
        {q.data?.length === 0 && !send.isPending && (
          <div>
            <p className="text-lg font-semibold">Tell me what you need done.</p>
            <p className="mt-1 text-sm text-muted-foreground">I read your business records and prepare the work. Nothing is saved until you confirm it.</p>
            <ul className="mt-4 space-y-2">{examples.map((e) => <li key={e}><button onClick={() => go(e)} className="w-full rounded-lg border bg-card px-3 py-2.5 text-left text-sm transition-colors hover:bg-accent">{e}</button></li>)}</ul>
          </div>
        )}
        {q.data?.map((m) => m.role === 'user'
          ? <p key={m.id} className="ml-8 w-fit max-w-full justify-self-end rounded-xl bg-secondary px-3 py-2 text-sm break-words whitespace-pre-wrap">{m.content}</p>
          : (
            <div key={m.id} className="space-y-3">
              <div>
                <p className="text-xs font-medium text-info">{agentNames[m.agent] ?? 'AI Brain'}</p>
                <p className="mt-1 text-sm leading-relaxed break-words whitespace-pre-wrap">{m.content}</p>
                <Assumptions items={m.assumptions} />
              </div>
              {m.actions.map((a: Rec) => <ActionCard key={a.id} a={a} />)}
            </div>
          ))}
        {send.isPending && <><p className="ml-8 w-fit rounded-xl bg-secondary px-3 py-2 text-sm break-words whitespace-pre-wrap">{send.variables}</p><p className="animate-pulse text-sm text-muted-foreground">Reading your records and preparing an answer</p></>}
        <div ref={end} />
      </div>
      <form className="border-t p-3" onSubmit={(e) => { e.preventDefault(); go(text) }}>
        <div className="rounded-xl border border-input bg-card p-2 focus-within:border-ring">
          <textarea ref={input} value={text} maxLength={4000} rows={2} aria-label="Message to AI Brain" placeholder="Record an expense of 5,000 for..."
            onChange={(e) => setText(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) { e.preventDefault(); go(text) } }}
            className="block w-full resize-none bg-transparent px-1.5 py-1 text-sm outline-none placeholder:text-muted-foreground" />
          <div className="mt-1 flex items-center justify-between">
            <NativeSelect size="sm" aria-label="Agent" value={agent} onChange={(e) => setAgent(e.target.value)}>
              <NativeSelectOption value="">Pick agent for me</NativeSelectOption>
              {Object.entries(agentNames).map(([v, l]) => <NativeSelectOption key={v} value={v}>{l}</NativeSelectOption>)}
            </NativeSelect>
            <Button type="submit" size="icon-lg" aria-label="Send" disabled={!text.trim() || send.isPending} className="ai-fill"><ArrowUp /></Button>
          </div>
        </div>
      </form>
    </aside>
  )
}
