import { Loader2, Sparkles, Trash2 } from 'lucide-react'
import { useEffect, useState, type FormEvent, type ReactNode } from 'react'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { NativeSelect, NativeSelectOption } from '@/components/ui/native-select'
import { Skeleton } from '@/components/ui/skeleton'
import { Textarea } from '@/components/ui/textarea'
import { cn } from '@/lib/utils'

export function Page({ title, note, actions, children }: { title: string; note?: string; actions?: ReactNode; children: ReactNode }) {
  useEffect(() => { document.title = `${title} | VentureOS AI` }, [title])
  return (
    <div className="mx-auto w-full max-w-6xl px-4 pt-6 pb-28 sm:px-6 lg:pb-12">
      <header className="mb-6 flex flex-wrap items-end justify-between gap-x-6 gap-y-3">
        <div className="min-w-0">
          <h1 className="text-2xl font-semibold tracking-tight">{title}</h1>
          {note && <p className="mt-1 max-w-[65ch] text-sm text-muted-foreground">{note}</p>}
        </div>
        {actions && <div className="flex flex-wrap gap-2">{actions}</div>}
      </header>
      {children}
    </div>
  )
}

export function Panel({ title, aside, children, className }: { title?: string; aside?: ReactNode; children: ReactNode; className?: string }) {
  return (
    <section className={cn('min-w-0 rounded-xl border bg-card p-4 sm:p-5', className)}>
      {(title || aside) && <div className="mb-4 flex flex-wrap items-center justify-between gap-2"><h2 className="font-semibold">{title}</h2>{aside}</div>}
      {children}
    </section>
  )
}

const tones = {
  ok: 'border-ok/40 bg-ok/15 text-ok', warn: 'border-warn/40 bg-warn/15 text-warn', bad: 'border-bad/40 bg-bad/15 text-bad',
  info: 'border-info/40 bg-info/15 text-info', none: 'border-white/20 bg-white/8 text-foreground/80',
}
export type Tone = keyof typeof tones
export const Pill = ({ tone = 'none', children }: { tone?: Tone; children: ReactNode }) =>
  <span className={cn('inline-flex shrink-0 items-center gap-1 rounded-md border px-1.5 py-0.5 text-xs font-semibold whitespace-nowrap', tones[tone])}>{children}</span>

export const Empty = ({ title, children, action }: { title: string; children?: ReactNode; action?: ReactNode }) => (
  <div className="flex flex-col items-start gap-1 py-6">
    <p className="font-medium">{title}</p>
    <p className="max-w-[55ch] text-sm text-muted-foreground">{children}</p>
    {action && <div className="mt-3">{action}</div>}
  </div>
)

export function Load({ q, children }: { q: { isPending: boolean; error: Error | null; refetch: () => unknown }[]; children: () => ReactNode }) {
  const failed = q.find((x) => x.error)
  if (failed) return <Empty title="This did not load" action={<Button variant="outline" onClick={() => q.forEach((x) => x.refetch())}>Try again</Button>}>{failed.error!.message}</Empty>
  if (q.some((x) => x.isPending)) return <div className="grid gap-3" aria-busy="true" aria-label="Loading"><Skeleton className="h-24" /><Skeleton className="h-40" /><Skeleton className="h-24" /></div>
  return <>{children()}</>
}

/** The gradient marks AI actions everywhere, so nobody mistakes them for plain ones. */
export function AiButton({ busy, children, className, ...props }: { busy?: boolean } & React.ComponentProps<typeof Button>) {
  return (
    <Button size="lg" disabled={busy || props.disabled} {...props} className={cn('ai-fill px-3 transition-[filter] duration-200 hover:brightness-115', className)}>
      {busy ? <Loader2 className="animate-spin" /> : <Sparkles />}{busy ? 'Thinking' : children}
    </Button>
  )
}
export function AiPanel({ title, children, note = 'Written by AI. Check it before you use it.' }: { title: string; children: ReactNode; note?: string }) {
  return (
    <section className="ai-surface min-w-0 rounded-xl p-4 sm:p-5" aria-live="polite">
      <div className="mb-3 flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
        <h2 className="flex items-center gap-2 font-semibold"><Sparkles className="size-4 self-center text-info" />{title}</h2>
        <p className="text-xs text-muted-foreground">{note}</p>
      </div>
      {children}
    </section>
  )
}
export const Assumptions = ({ items }: { items: string[] }) => items.length ? (
  <div className="mt-4 rounded-lg border border-dashed border-warn/50 bg-warn/8 p-3 text-sm">
    <p className="font-medium text-warn">AI assumptions, not your recorded data</p>
    <ul className="mt-1.5 list-disc space-y-1 pl-4 text-foreground/85">{items.map((a, i) => <li key={i}>{a}</li>)}</ul>
  </div>
) : null

export function DeleteButton({ name, onDelete, busy }: { name: string; onDelete: () => void; busy?: boolean }) {
  const [ask, setAsk] = useState(false)
  useEffect(() => { if (!ask) return; const t = setTimeout(() => setAsk(false), 4000); return () => clearTimeout(t) }, [ask])
  return ask
    ? <Button variant="destructive" size="sm" disabled={busy} onClick={onDelete}>Delete?</Button>
    : <Button variant="ghost" size="icon" aria-label={`Delete ${name}`} title="Delete" onClick={() => setAsk(true)} className="text-muted-foreground hover:text-destructive"><Trash2 /></Button>
}

export interface Field { name: string; label: string; type?: 'text' | 'number' | 'date' | 'email' | 'tel' | 'textarea' | 'select' | 'checkbox'; options?: [string, string][]; required?: boolean; wide?: boolean; placeholder?: string; initial?: any }
export const options = (...v: string[]): [string, string][] => v.map((x) => [x, (x[0].toUpperCase() + x.slice(1)).replaceAll('_', ' ')])

export function RecordDialog({ title, note, fields, record, open, onClose, onSave, saveLabel = 'Save' }: {
  title: string; note?: string; fields: Field[]; record?: Record<string, any> | null; open: boolean; onClose: () => void
  onSave: (v: Record<string, any>) => Promise<unknown>; saveLabel?: string
}) {
  const [busy, setBusy] = useState(false)
  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const data = new FormData(e.currentTarget), out: Record<string, any> = record?.id ? { id: record.id } : {}
    for (const f of fields) {
      const v = data.get(f.name)
      if (f.type === 'checkbox') out[f.name] = v === 'on'
      else if (f.type === 'number') out[f.name] = v === '' ? 0 : Number(v)
      else out[f.name] = v
    }
    setBusy(true)
    try { await onSave(out); onClose() } catch { /* The mutation already showed the reason. */ } finally { setBusy(false) }
  }
  return (
    <Dialog open={open} onOpenChange={(o) => { if (!o) onClose() }}>
      <DialogContent className="max-h-[calc(100dvh-2rem)] overflow-y-auto p-5 sm:max-w-lg">
        <DialogHeader><DialogTitle className="text-lg font-semibold">{title}</DialogTitle><DialogDescription className={note ? '' : 'sr-only'}>{note ?? 'Fill in the form and save.'}</DialogDescription></DialogHeader>
        <form onSubmit={submit} className="grid grid-cols-2 gap-x-3 gap-y-4">
          {fields.map((f) => {
            const id = 'f-' + f.name, value = record?.[f.name] ?? f.initial ?? ''
            const common = { id, name: f.name, required: f.required, placeholder: f.placeholder }
            if (f.type === 'checkbox') return <label key={f.name} className="col-span-2 flex items-center gap-2 text-sm"><input type="checkbox" name={f.name} defaultChecked={Boolean(value)} className="size-4" />{f.label}</label>
            return (
              <div key={f.name} className={cn('grid content-start gap-1.5', f.wide || f.type === 'textarea' ? 'col-span-2' : 'col-span-2 sm:col-span-1')}>
                <Label htmlFor={id}>{f.label}{!f.required && <span className="font-normal text-muted-foreground">optional</span>}</Label>
                {f.type === 'textarea' ? <Textarea {...common} defaultValue={value} rows={4} />
                  : f.type === 'select' ? <NativeSelect {...common} defaultValue={value} className="w-full">{f.options!.map(([v, l]) => <NativeSelectOption key={v} value={v}>{l}</NativeSelectOption>)}</NativeSelect>
                  : <Input {...common} type={f.type ?? 'text'} defaultValue={value} {...(f.type === 'number' ? { min: 0, step: 'any', inputMode: 'decimal' as const } : {})} />}
              </div>
            )
          })}
          <div className="col-span-2 flex justify-end gap-2 pt-1">
            <Button type="button" variant="outline" size="lg" onClick={onClose}>Cancel</Button>
            <Button type="submit" size="lg" disabled={busy}>{busy ? 'Saving' : saveLabel}</Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  )
}
