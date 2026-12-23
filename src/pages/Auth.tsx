import { useState, type FormEvent } from 'react'
import { toast } from 'sonner'
import { Logo } from '@/components/Shell'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { supabase } from '@/lib/api'

type Mode = 'in' | 'up' | 'reset'
const text = { in: ['Sign in', 'Sign in'], up: ['Create your account', 'Create account'], reset: ['Reset your password', 'Email me a reset link'] }

export function Auth() {
  const [mode, setMode] = useState<Mode>('in'), [busy, setBusy] = useState(false), [error, setError] = useState(''), [sent, setSent] = useState('')
  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const f = new FormData(e.currentTarget), email = String(f.get('email')), password = String(f.get('password') ?? '')
    setBusy(true); setError(''); setSent('')
    try {
      const a = supabase!.auth
      if (mode === 'in') { const { error } = await a.signInWithPassword({ email, password }); if (error) throw error }
      if (mode === 'up') {
        const { data, error } = await a.signUp({ email, password, options: { emailRedirectTo: location.origin } })
        if (error) throw error
        if (!data.session) setSent('Check your email and open the link to finish.')
      }
      if (mode === 'reset') { const { error } = await a.resetPasswordForEmail(email, { redirectTo: location.origin }); if (error) throw error; setSent('If that account exists, a reset link is on its way.') }
    } catch (e) { setError((e as Error).message) } finally { setBusy(false) }
  }
  const swap = (m: Mode, l: string) => <button type="button" onClick={() => { setMode(m); setError(''); setSent('') }} className="text-info underline-offset-4 hover:underline">{l}</button>
  return (
    <main className="grid min-h-dvh lg:grid-cols-[1.1fr_1fr]">
      <div className="ai-fill flex flex-col justify-between gap-10 p-6 sm:p-10">
        <Logo />
        <div className="max-w-xl">
          <h1 className="text-4xl leading-tight font-semibold tracking-tight sm:text-5xl">Say it. Check it. It is in your books.</h1>
          <p className="mt-4 max-w-[48ch] text-white/90 sm:text-lg">Plans, customers, projects, money and marketing in one workspace, with an AI Brain that prepares the work and waits for your OK.</p>
        </div>
        <p className="font-medium">Think. Plan. Execute. Grow.</p>
      </div>
      <div className="flex items-center justify-center p-6 sm:p-10">
        <form onSubmit={submit} className="grid w-full max-w-sm gap-4">
          <h2 className="text-2xl font-semibold tracking-tight">{text[mode][0]}</h2>
          <div className="grid gap-1.5"><Label htmlFor="email">Email</Label><Input id="email" name="email" type="email" autoComplete="email" required className="h-10" /></div>
          {mode !== 'reset' && <div className="grid gap-1.5"><Label htmlFor="password">Password</Label><Input id="password" name="password" type="password" minLength={mode === 'up' ? 8 : undefined} autoComplete={mode === 'up' ? 'new-password' : 'current-password'} required className="h-10" />{mode === 'up' && <p className="text-xs text-muted-foreground">At least 8 characters.</p>}</div>}
          {error && <p role="alert" className="text-sm text-bad">{error}</p>}
          {sent && <p role="status" className="text-sm text-ok">{sent}</p>}
          <Button type="submit" size="lg" className="h-10" disabled={busy}>{busy ? 'One moment' : text[mode][1]}</Button>
          <div className="flex justify-between text-sm">{mode === 'in' ? <>{swap('up', 'Create an account')}{swap('reset', 'Forgot password?')}</> : swap('in', 'Back to sign in')}</div>
        </form>
      </div>
    </main>
  )
}

export function NewPassword({ onDone }: { onDone: () => void }) {
  const [busy, setBusy] = useState(false)
  return (
    <main className="grid min-h-dvh place-items-center p-6">
      <form className="grid w-full max-w-sm gap-4" onSubmit={async (e) => {
        e.preventDefault(); setBusy(true)
        const { error } = await supabase!.auth.updateUser({ password: String(new FormData(e.currentTarget).get('password')) })
        setBusy(false)
        if (error) toast.error(error.message); else { toast.success('Password changed'); onDone() }
      }}>
        <h1 className="text-2xl font-semibold">Choose a new password</h1>
        <div className="grid gap-1.5"><Label htmlFor="np">New password</Label><Input id="np" name="password" type="password" minLength={8} autoComplete="new-password" required className="h-10" /></div>
        <Button type="submit" size="lg" disabled={busy}>Save password</Button>
      </form>
    </main>
  )
}
