import { useMutation, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import { Page, Panel } from '@/components/kit'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { NativeSelect, NativeSelectOption } from '@/components/ui/native-select'
import { Textarea } from '@/components/ui/textarea'
import { api, supabase } from '@/lib/api'
import { useBusiness } from '@/lib/format'
import { categories, currencies } from './Onboarding'

export default function SettingsPage() {
  const b = useBusiness(), qc = useQueryClient()
  const save = useMutation({ mutationFn: (v: object) => api('/business', 'PATCH', v), onSuccess: async () => { await qc.invalidateQueries(); toast.success('Saved') }, onError: (e) => { toast.error(e.message) } })
  return (
    <Page title="Settings" note="The AI Brain uses this profile to tailor its advice." actions={supabase && <Button size="lg" variant="outline" onClick={() => supabase!.auth.signOut()}>Sign out</Button>}>
      <Panel className="max-w-xl"><form className="grid gap-4" onSubmit={(e) => { e.preventDefault(); save.mutate(Object.fromEntries(new FormData(e.currentTarget))) }}>
        <div className="grid gap-1.5"><Label htmlFor="name">Business name</Label><Input id="name" name="name" required maxLength={120} defaultValue={b.name} /></div>
        <div className="grid grid-cols-2 gap-3"><div className="grid gap-1.5"><Label htmlFor="category">Category</Label><NativeSelect id="category" name="category" defaultValue={b.category} className="w-full">{categories.map(([v, l]) => <NativeSelectOption key={v} value={v}>{l}</NativeSelectOption>)}</NativeSelect></div><div className="grid gap-1.5"><Label htmlFor="currency">Currency</Label><NativeSelect id="currency" name="currency" defaultValue={b.currency} className="w-full">{currencies.map((c) => <NativeSelectOption key={c}>{c}</NativeSelectOption>)}</NativeSelect></div></div>
        <p className="text-sm text-muted-foreground">Changing the currency changes the label only. Amounts are not converted.</p>
        <div className="grid gap-1.5"><Label htmlFor="description">What you do</Label><Textarea id="description" name="description" maxLength={1000} rows={4} defaultValue={b.description} /></div>
        <Button type="submit" size="lg" className="w-fit" disabled={save.isPending}>{save.isPending ? 'Saving' : 'Save changes'}</Button>
      </form></Panel>
    </Page>
  )
}
