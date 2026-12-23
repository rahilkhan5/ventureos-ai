import { Copy, Mail, Pencil, Phone, Plus } from 'lucide-react'
import { useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { toast } from 'sonner'
import { AiButton, AiPanel, DeleteButton, Empty, Load, options, Page, Panel, Pill, RecordDialog, type Field, type Tone } from '@/components/kit'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { NativeSelect, NativeSelectOption } from '@/components/ui/native-select'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { Textarea } from '@/components/ui/textarea'
import { useDraft, useList, useRemove, useSave, type Rec } from '@/lib/api'
import { copy, day, label, today, useMoney } from '@/lib/format'

const stages: [string, Tone][] = [['lead', 'none'], ['contacted', 'info'], ['proposal', 'warn'], ['won', 'ok'], ['lost', 'bad']]
const fields: Field[] = [
  { name: 'name', label: 'Name', required: true }, { name: 'company', label: 'Company' }, { name: 'email', label: 'Email', type: 'email' }, { name: 'phone', label: 'Phone', type: 'tel' },
  { name: 'stage', label: 'Stage', type: 'select', required: true, options: options('lead', 'contacted', 'proposal', 'won', 'lost') }, { name: 'value', label: 'Deal value', type: 'number' },
  { name: 'source', label: 'Source', placeholder: 'Instagram, referral' }, { name: 'next_follow_up', label: 'Next follow-up', type: 'date' }, { name: 'notes', label: 'Notes', type: 'textarea' },
]

function Inquiry({ i, customer }: { i: Rec; customer?: Rec }) {
  const save = useSave('inquiries'), remove = useRemove('inquiries'), draft = useDraft<{ reply: string }>('customer_reply')
  const [reply, setReply] = useState(i.reply)
  return (
    <li className="py-4 first:pt-0">
      <div className="flex items-start justify-between gap-3"><p className="font-medium">{customer?.name ?? 'Customer'} <span className="font-normal text-muted-foreground">{customer?.company}</span></p><div className="flex items-center gap-1"><Pill tone={i.status === 'open' ? 'warn' : 'ok'}>{label(i.status)}</Pill><DeleteButton name="inquiry" onDelete={() => remove.mutate(i.id)} /></div></div>
      <p className="mt-1 max-w-[70ch] whitespace-pre-wrap">{i.message}</p>
      <Textarea aria-label="Reply" value={reply} onChange={(e) => setReply(e.target.value)} rows={3} maxLength={4000} placeholder="Write a reply, or let AI draft it" className="mt-3" />
      <div className="mt-2 flex flex-wrap gap-2">
        <AiButton busy={draft.isPending} onClick={() => draft.mutate({ customer: customer?.name ?? 'Customer', message: i.message }, { onSuccess: (r) => setReply(r.reply), onError: (e) => { toast.error(e.message) } })}>Draft reply</AiButton>
        <Button size="lg" variant="outline" disabled={!reply} onClick={() => copy(reply).then(() => toast.success('Copied. Paste it in your chat or email.'), () => toast.error('Copy failed. Select the text and copy it.'))}><Copy />Copy</Button>
        <Button size="lg" variant="outline" disabled={!reply || save.isPending} onClick={() => save.mutate({ id: i.id, reply, status: 'replied' }, { onSuccess: () => { toast.success('Marked as replied') } })}>Mark as replied</Button>
      </div>
    </li>
  )
}

export default function Crm() {
  const customers = useList('customers'), inquiries = useList('inquiries'), save = useSave('customers'), saveInq = useSave('inquiries'), remove = useRemove('customers')
  const money = useMoney(), follow = useDraft<any>('follow_ups'), [params, setParams] = useSearchParams()
  const [edit, setEdit] = useState<Rec | {} | null>(null), [asking, setAsking] = useState(false), [find, setFind] = useState('')
  const all = customers.data ?? []
  const shown = all.filter((c) => `${c.name} ${c.company} ${c.email}`.toLowerCase().includes(find.toLowerCase()))
  return (
    <Page title="Customers" note="Every lead, where it stands, and who is waiting for you." actions={<><AiButton busy={follow.isPending} onClick={() => follow.mutate(undefined, { onError: (e) => { toast.error(e.message) } })}>Who should I contact?</AiButton><Button size="lg" onClick={() => setEdit({})}><Plus />Add customer</Button></>}>
      {follow.data && <div className="mb-4"><AiPanel title="Suggested follow-ups">{follow.data.suggestions.length ? <ul className="divide-y">{follow.data.suggestions.map((s: any, i: number) => <li key={i} className="grid gap-1 py-3 text-sm"><p className="font-medium">{s.customer}</p><p className="text-muted-foreground">{s.reason}</p><p className="max-w-[70ch]">{s.message}</p><Button variant="outline" className="w-fit" onClick={() => copy(s.message).then(() => toast.success('Copied'), () => toast.error('Copy failed'))}><Copy />Copy message</Button></li>)}</ul> : <p className="text-sm">No open customers to contact.</p>}</AiPanel></div>}
      <Load q={[customers, inquiries]}>{() => (
        <Tabs value={params.get('tab') ?? 'pipeline'} onValueChange={(t) => setParams({ tab: String(t) }, { replace: true })}>
          <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
            <TabsList><TabsTrigger value="pipeline" className="px-3">Pipeline</TabsTrigger><TabsTrigger value="inquiries" className="px-3">Inquiries ({inquiries.data!.filter((i) => i.status === 'open').length})</TabsTrigger></TabsList>
            {params.get('tab') !== 'inquiries' && all.length > 0 && <Input type="search" aria-label="Search customers" placeholder="Search customers" value={find} onChange={(e) => setFind(e.target.value)} className="w-full sm:w-60" />}
          </div>
          <TabsContent value="pipeline">
            {!all.length ? <Panel><Empty title="No customers yet" action={<Button size="lg" onClick={() => setEdit({})}><Plus />Add customer</Button>}>Add the first person who asked about your work.</Empty></Panel>
              : !shown.length ? <Empty title="No match">Nobody matches "{find}".</Empty>
              : <div className="space-y-6">{stages.map(([stage, tone]) => {
                const list = shown.filter((c) => c.stage === stage)
                if (!list.length) return null
                return (
                  <section key={stage}>
                    <div className="mb-2 flex items-center gap-3"><h2><Pill tone={tone}>{label(stage)}</Pill></h2><span className="num text-muted-foreground">{list.length} worth {money(list.reduce((s, c) => s + c.value, 0))}</span></div>
                    <ul className="divide-y rounded-xl border bg-card">{list.map((c) => (
                      <li key={c.id} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-4 gap-y-2 px-4 py-3 md:grid-cols-[minmax(0,1.6fr)_8rem_9.5rem_8.5rem_8.5rem]">
                        <div className="min-w-0"><p className="font-medium">{c.name} <span className="font-normal text-muted-foreground">{c.company}</span></p><p className="truncate text-muted-foreground" title={c.notes}>{c.notes || c.source}</p></div>
                        <p className="num text-right font-medium">{money(c.value)}</p>
                        <p className="text-muted-foreground">{c.next_follow_up && !['won', 'lost'].includes(stage) ? <Pill tone={c.next_follow_up < today() ? 'bad' : 'info'}>Follow up {day(c.next_follow_up)}</Pill> : ''}</p>
                        <NativeSelect size="sm" aria-label={`Stage of ${c.name}`} value={c.stage} disabled={save.isPending} onChange={(e) => save.mutate({ id: c.id, stage: e.target.value })}>{stages.map(([s]) => <NativeSelectOption key={s} value={s}>{label(s)}</NativeSelectOption>)}</NativeSelect>
                        <div className="col-span-2 flex justify-end md:col-span-1">
                          {c.phone && <a href={`tel:${c.phone}`} aria-label={`Call ${c.name}`} className="grid size-8 place-items-center text-muted-foreground hover:text-foreground"><Phone className="size-4" /></a>}
                          {c.email && <a href={`mailto:${c.email}`} aria-label={`Email ${c.name}`} className="grid size-8 place-items-center text-muted-foreground hover:text-foreground"><Mail className="size-4" /></a>}
                          <Button variant="ghost" size="icon" aria-label={`Edit ${c.name}`} onClick={() => setEdit(c)}><Pencil /></Button><DeleteButton name={c.name} onDelete={() => remove.mutate(c.id)} />
                        </div>
                      </li>
                    ))}</ul>
                  </section>
                )
              })}</div>}
          </TabsContent>
          <TabsContent value="inquiries">
            <Panel title="Inquiries" aside={<Button variant="outline" size="lg" disabled={!all.length} onClick={() => setAsking(true)}><Plus />Log inquiry</Button>}>
              {inquiries.data!.length ? <ul className="divide-y">{[...inquiries.data!].sort((a, b) => a.status.localeCompare(b.status)).map((i) => <Inquiry key={i.id} i={i} customer={all.find((c) => c.id === i.customer_id)} />)}</ul> : <Empty title="No inquiries logged">{all.length ? 'Paste a question a customer sent you, then draft the reply here.' : 'Add a customer first, then log what they asked.'}</Empty>}
            </Panel>
          </TabsContent>
        </Tabs>
      )}</Load>
      <RecordDialog title={edit && 'id' in edit ? 'Edit customer' : 'Add customer'} fields={fields} record={edit} open={Boolean(edit)} onClose={() => setEdit(null)} onSave={(v) => save.mutateAsync(v)} />
      <RecordDialog title="Log inquiry" fields={[{ name: 'customer_id', label: 'Customer', type: 'select', required: true, wide: true, options: all.map((c) => [c.id, c.name]) }, { name: 'message', label: 'What did they ask?', type: 'textarea', required: true }]} open={asking} onClose={() => setAsking(false)} onSave={(v) => saveInq.mutateAsync(v)} />
    </Page>
  )
}
