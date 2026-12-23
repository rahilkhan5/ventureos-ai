import { useMutation, useQueryClient } from '@tanstack/react-query'
import { BriefcaseBusiness, GraduationCap, Rocket, Store } from 'lucide-react'
import { useState } from 'react'
import { toast } from 'sonner'
import { Logo } from '@/components/Shell'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { NativeSelect, NativeSelectOption } from '@/components/ui/native-select'
import { Textarea } from '@/components/ui/textarea'
import { api, supabase } from '@/lib/api'
import { cn } from '@/lib/utils'

export const categories = [
  ['student', 'Student', 'Starting a first business', GraduationCap], ['freelancer', 'Freelancer', 'Managing clients and projects', BriefcaseBusiness],
  ['startup', 'Startup founder', 'Getting operations in order', Rocket], ['small_business', 'Small business', 'Running day to day work', Store],
] as const
export const currencies = ['PKR', 'USD', 'EUR', 'GBP', 'AED', 'SAR', 'INR']

export function Onboarding() {
  const qc = useQueryClient(), [category, setCategory] = useState('freelancer')
  const save = useMutation({ mutationFn: (b: object) => api('/business', 'POST', b), onSuccess: () => qc.invalidateQueries({ queryKey: ['me'] }), onError: (e) => { toast.error(e.message) } })
  return (
    <main className="mx-auto max-w-2xl px-4 py-8 sm:py-14">
      <div className="flex items-center justify-between"><Logo />{supabase && <Button variant="ghost" onClick={() => supabase!.auth.signOut()}>Sign out</Button>}</div>
      <h1 className="mt-10 text-3xl font-semibold tracking-tight">Set up your workspace</h1>
      <p className="mt-2 text-muted-foreground">Your answers shape the shortcuts and advice you see.</p>
      <form className="mt-8 grid gap-6" onSubmit={(e) => {
        e.preventDefault()
        const f = new FormData(e.currentTarget)
        save.mutate({ name: f.get('name'), description: f.get('description'), currency: f.get('currency'), category, demo: f.get('demo') === 'on' })
      }}>
        <fieldset>
          <legend className="mb-2 text-sm font-medium">What describes you best?</legend>
          <div className="grid gap-2 sm:grid-cols-2">{categories.map(([v, l, d, Icon]) => (
            <label key={v} className={cn('flex cursor-pointer items-center gap-3 rounded-xl border bg-card p-3.5 transition-colors has-focus-visible:outline-2 has-focus-visible:outline-ring', category === v ? 'border-info bg-info/10' : 'hover:bg-accent')}>
              <input type="radio" name="category" value={v} checked={category === v} onChange={() => setCategory(v)} className="sr-only" />
              <Icon className={cn('size-5', category === v ? 'text-info' : 'text-muted-foreground')} /><span><span className="block font-medium">{l}</span><span className="text-sm text-muted-foreground">{d}</span></span>
            </label>
          ))}</div>
        </fieldset>
        <div className="grid gap-4 sm:grid-cols-[1fr_8rem]">
          <div className="grid gap-1.5"><Label htmlFor="name">Business or brand name</Label><Input id="name" name="name" required maxLength={120} className="h-10" /></div>
          <div className="grid gap-1.5"><Label htmlFor="currency">Currency</Label><NativeSelect id="currency" name="currency" className="w-full">{currencies.map((c) => <NativeSelectOption key={c}>{c}</NativeSelectOption>)}</NativeSelect></div>
        </div>
        <div className="grid gap-1.5"><Label htmlFor="description">What do you do? <span className="font-normal text-muted-foreground">optional</span></Label><Textarea id="description" name="description" maxLength={1000} rows={3} placeholder="I build websites for local shops." /></div>
        <label className="flex gap-3 text-sm"><input type="checkbox" name="demo" defaultChecked className="mt-0.5 size-4" /><span>Add sample records so I can look around. <span className="text-muted-foreground">They are fictional, and you can delete them.</span></span></label>
        <Button type="submit" size="lg" className="h-11 sm:w-fit sm:px-6" disabled={save.isPending}>{save.isPending ? 'Setting up' : 'Open my workspace'}</Button>
      </form>
    </main>
  )
}
