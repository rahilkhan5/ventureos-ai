import { Copy, Pencil, Plus } from 'lucide-react'
import { useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { toast } from 'sonner'
import { AiButton, AiPanel, DeleteButton, Empty, Load, options, Page, Panel, Pill, RecordDialog, type Field, type Tone } from '@/components/kit'
import { Button } from '@/components/ui/button'
import { Label } from '@/components/ui/label'
import { NativeSelect, NativeSelectOption } from '@/components/ui/native-select'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { Textarea } from '@/components/ui/textarea'
import { useDraft, useList, useRemove, useSave } from '@/lib/api'
import { copy, day, label, today, useMoney } from '@/lib/format'

const channels = ['Instagram', 'Facebook', 'LinkedIn', 'TikTok', 'WhatsApp', 'Email']
const chan = channels.map((c): [string, string] => [c, c])
const tone: Record<string, Tone> = { draft: 'none', scheduled: 'info', published: 'ok', planned: 'none', active: 'info', completed: 'ok' }
const copyText = (t: string) => copy(t).then(() => toast.success('Copied'), () => toast.error('Copy failed. Select the text and copy it.'))

export default function Growth() {
  const posts = useList('posts'), campaigns = useList('campaigns'), savePost = useSave('posts'), saveCamp = useSave('campaigns'), delPost = useRemove('posts'), delCamp = useRemove('campaigns')
  const write = useDraft<any>('marketing'), ideas = useDraft<any>('engagement'), money = useMoney(), [params, setParams] = useSearchParams()
  const [post, setPost] = useState<Record<string, any> | null>(null), [camp, setCamp] = useState<Record<string, any> | null>(null), [channel, setChannel] = useState('Instagram'), [kept, setKept] = useState<number[]>([])
  const fail = { onError: (e: Error) => { toast.error(e.message) } }
  const postFields: Field[] = [
    { name: 'title', label: 'Title', required: true, wide: true }, { name: 'body', label: 'Text', type: 'textarea' }, { name: 'channel', label: 'Channel', type: 'select', required: true, options: chan }, { name: 'status', label: 'Status', type: 'select', required: true, options: options('draft', 'scheduled', 'published') },
    { name: 'scheduled_for', label: 'Date', type: 'date' }, { name: 'campaign_id', label: 'Campaign', type: 'select', options: [['', 'None'], ...(campaigns.data ?? []).map((c): [string, string] => [c.id, c.name])] },
  ]
  const campFields: Field[] = [
    { name: 'name', label: 'Name', required: true, wide: true }, { name: 'goal', label: 'Goal', wide: true, placeholder: 'Get 5 new leads' }, { name: 'channel', label: 'Channel', type: 'select', required: true, options: chan }, { name: 'budget', label: 'Budget', type: 'number' },
    { name: 'start_date', label: 'Starts', type: 'date' }, { name: 'end_date', label: 'Ends', type: 'date' }, { name: 'status', label: 'Status', type: 'select', required: true, options: options('planned', 'active', 'completed') },
  ]
  return (
    <Page title="Growth" note="Write posts, plan the calendar and organise campaigns. You publish them yourself." actions={<><AiButton busy={ideas.isPending} onClick={() => ideas.mutate(undefined, fail)}>Engagement ideas</AiButton><Button size="lg" variant="outline" onClick={() => setCamp({})}><Plus />Campaign</Button><Button size="lg" onClick={() => setPost({})}><Plus />Post</Button></>}>
      {ideas.data && <div className="mb-4"><AiPanel title="Ways to engage your customers"><ul className="grid gap-4 text-sm sm:grid-cols-2">{ideas.data.ideas.map((x: any, i: number) => <li key={i}><p className="font-medium">{x.title}</p><p className="text-foreground/80">{x.detail}</p></li>)}</ul></AiPanel></div>}
      <Load q={[posts, campaigns]}>{() => (
        <Tabs value={params.get('tab') ?? 'content'} onValueChange={(t) => setParams({ tab: String(t) }, { replace: true })}>
          <TabsList className="mb-3"><TabsTrigger value="content" className="px-3">Content</TabsTrigger><TabsTrigger value="campaigns" className="px-3">Campaigns</TabsTrigger></TabsList>
          <TabsContent value="content"><div className="grid items-start gap-4 lg:grid-cols-[20rem_minmax(0,1fr)]">
            <Panel title="Write with AI"><form className="grid gap-4" onSubmit={(e) => { e.preventDefault(); const f = new FormData(e.currentTarget); setKept([]); write.mutate({ topic: f.get('topic'), channel, tone: f.get('tone'), count: Number(f.get('count')) }, fail) }}>
              <div className="grid gap-1.5"><Label htmlFor="topic">What is it about?</Label><Textarea id="topic" name="topic" required minLength={2} maxLength={1000} rows={3} placeholder="Our new delivery service in the city" /></div>
              <div className="grid grid-cols-2 gap-3"><div className="grid gap-1.5"><Label htmlFor="ch">Channel</Label><NativeSelect id="ch" className="w-full" value={channel} onChange={(e) => setChannel(e.target.value)}>{channels.map((c) => <NativeSelectOption key={c}>{c}</NativeSelectOption>)}</NativeSelect></div><div className="grid gap-1.5"><Label htmlFor="count">How many</Label><NativeSelect id="count" name="count" defaultValue="3" className="w-full">{[1, 2, 3, 4, 5].map((c) => <NativeSelectOption key={c}>{c}</NativeSelectOption>)}</NativeSelect></div></div>
              <div className="grid gap-1.5"><Label htmlFor="tone">Tone</Label><NativeSelect id="tone" name="tone" className="w-full">{['Friendly', 'Professional', 'Playful', 'Direct'].map((c) => <NativeSelectOption key={c}>{c}</NativeSelectOption>)}</NativeSelect></div><AiButton type="submit" busy={write.isPending}>Write posts</AiButton>
            </form></Panel>
            <div className="grid min-w-0 gap-4">
              {write.data && <AiPanel title="New drafts" note="Not saved until you keep them."><ul className="divide-y">{write.data.posts.map((p: any, i: number) => <li key={i} className="py-3"><p className="font-medium">{p.title}</p><p className="mt-1 max-w-[70ch] break-words whitespace-pre-wrap">{p.body}</p><div className="mt-2 flex gap-2"><Button variant="outline" disabled={kept.includes(i) || savePost.isPending} onClick={() => savePost.mutate({ title: p.title.slice(0, 200), body: p.body, channel: write.variables ? String(write.variables.channel) : channel, ai_generated: true }, { onSuccess: () => { setKept((k) => [...k, i]); toast.success('Saved as draft') } })}>{kept.includes(i) ? 'Saved' : 'Keep as draft'}</Button><Button variant="ghost" onClick={() => copyText(p.body)}><Copy />Copy</Button></div></li>)}</ul></AiPanel>}
              {posts.data!.length ? [['scheduled', 'Calendar'], ['draft', 'Drafts'], ['published', 'Published']].map(([s, name]) => {
                const list = posts.data!.filter((p) => p.status === s).sort((a, b) => (a.scheduled_for ?? '9').localeCompare(b.scheduled_for ?? '9'))
                return list.length > 0 && <Panel key={s} title={name}><ul className="divide-y">{list.map((p) => <li key={p.id} className="flex items-start gap-3 py-3 first:pt-0 last:pb-0">{s === 'scheduled' && <p className={`num w-14 shrink-0 font-semibold ${p.scheduled_for && p.scheduled_for < today() ? 'text-bad' : 'text-info'}`}>{day(p.scheduled_for) || 'No date'}</p>}<div className="min-w-0 flex-1"><p className="font-medium">{p.title}</p><p className="line-clamp-2 text-muted-foreground">{p.body}</p><p className="mt-1.5 flex flex-wrap gap-1.5"><Pill>{p.channel}</Pill>{p.ai_generated && <Pill tone="info">AI draft</Pill>}</p></div><div className="flex"><Button variant="ghost" size="icon" aria-label={`Copy ${p.title}`} onClick={() => copyText(p.body)}><Copy /></Button><Button variant="ghost" size="icon" aria-label={`Edit ${p.title}`} onClick={() => setPost(p)}><Pencil /></Button><DeleteButton name={p.title} onDelete={() => delPost.mutate(p.id)} /></div></li>)}</ul></Panel>
              }) : !write.data && <Empty title="No posts yet">Write a few with AI, keep the good ones, then give each a date.</Empty>}
            </div>
          </div></TabsContent>
          <TabsContent value="campaigns"><Panel>{campaigns.data!.length ? <ul className="divide-y">{campaigns.data!.map((c) => <li key={c.id} className="flex items-start gap-3 py-3 first:pt-0 last:pb-0"><div className="min-w-0 flex-1"><p className="flex flex-wrap items-center gap-2 font-medium">{c.name}<Pill tone={tone[c.status]}>{label(c.status)}</Pill></p><p>{c.goal}</p><p className="num mt-1 text-muted-foreground">{[c.channel, c.budget > 0 && `Budget ${money(c.budget)}`, c.start_date && `${day(c.start_date)}${c.end_date ? ` to ${day(c.end_date)}` : ''}`, `${posts.data!.filter((p) => p.campaign_id === c.id).length} posts`].filter(Boolean).join(', ')}</p></div><Button variant="ghost" size="icon" aria-label={`Edit ${c.name}`} onClick={() => setCamp(c)}><Pencil /></Button><DeleteButton name={c.name} onDelete={() => delCamp.mutate(c.id)} /></li>)}</ul> : <Empty title="No campaigns yet">A campaign groups posts around one goal, budget and date range.</Empty>}</Panel></TabsContent>
        </Tabs>
      )}</Load>
      <RecordDialog title={post?.id ? 'Edit post' : 'New post'} fields={postFields} record={post} open={Boolean(post)} onClose={() => setPost(null)} onSave={(v) => savePost.mutateAsync(v)} />
      <RecordDialog title={camp?.id ? 'Edit campaign' : 'New campaign'} fields={campFields} record={camp} open={Boolean(camp)} onClose={() => setCamp(null)} onSave={(v) => saveCamp.mutateAsync(v)} />
    </Page>
  )
}
