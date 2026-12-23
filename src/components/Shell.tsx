import { BriefcaseBusiness, ChartNoAxesCombined, House, Megaphone, Menu, Rocket, Settings, Sparkles, Users, Wallet } from 'lucide-react'
import { createContext, Suspense, useContext, useEffect, useState } from 'react'
import { NavLink, Outlet, useLocation } from 'react-router-dom'
import { Button } from '@/components/ui/button'
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from '@/components/ui/sheet'
import { Skeleton } from '@/components/ui/skeleton'
import { useBusiness } from '@/lib/format'
import { cn } from '@/lib/utils'
import { Brain } from './Brain'

const BrainContext = createContext<(text?: string) => void>(() => {})
export const useBrain = () => useContext(BrainContext)

const nav = [
  ['/', 'Home', House], ['/launch', 'Launch', Rocket], ['/crm', 'Customers', Users], ['/work', 'Work', BriefcaseBusiness],
  ['/finance', 'Finance', Wallet], ['/growth', 'Growth', Megaphone], ['/intelligence', 'Intelligence', ChartNoAxesCombined], ['/settings', 'Settings', Settings],
] as const

export const Logo = () => <span className="flex items-center gap-2 font-semibold tracking-tight"><img src="/favicon.svg" alt="" className="size-7" />VentureOS AI</span>

const Links = () => nav.map(([to, name, Icon]) => (
  <NavLink key={to} to={to} end={to === '/'} className={({ isActive }) => cn('flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors', isActive ? 'bg-accent text-foreground' : 'text-muted-foreground hover:bg-accent/50 hover:text-foreground')}>
    <Icon className="size-4.5" />{name}
  </NavLink>
))

export function Shell() {
  const b = useBusiness(), { pathname } = useLocation()
  const [brain, setBrain] = useState(false), [menu, setMenu] = useState(false)
  const [seed, setSeed] = useState({ text: '', n: 0 })
  const open = (text = '') => { setSeed((s) => ({ text, n: s.n + 1 })); setBrain(true) }
  useEffect(() => { setMenu(false); window.scrollTo(0, 0); if (window.innerWidth < 1024) setBrain(false) }, [pathname])
  useEffect(() => {
    const key = (e: KeyboardEvent) => { if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); open() } }
    window.addEventListener('keydown', key)
    return () => window.removeEventListener('keydown', key)
  }, [])
  return (
    <BrainContext value={open}>
      <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:z-50 focus:bg-primary focus:p-3 focus:text-primary-foreground">Skip to content</a>
      <div className="flex min-h-dvh">
        <div className="sticky top-0 hidden h-dvh w-56 shrink-0 flex-col border-r bg-sidebar p-3 lg:flex">
          <div className="px-2 py-2"><Logo /><p className="mt-3 truncate text-sm text-muted-foreground" title={b.name}>{b.name}</p></div>
          <nav aria-label="Main" className="mt-3 flex-1 space-y-1"><Links /></nav>
          <Button size="lg" onClick={() => (brain ? setBrain(false) : open())} aria-expanded={brain} className="ai-fill h-11 justify-start gap-3 px-3 hover:brightness-115"><Sparkles />Ask AI Brain<kbd className="ml-auto font-sans text-xs opacity-80">Ctrl K</kbd></Button>
        </div>
        <div className="min-w-0 flex-1">
          <div className="sticky top-0 z-30 flex items-center justify-between border-b bg-sidebar px-4 py-2.5 lg:hidden">
            <Logo />
            <Button variant="ghost" size="icon-lg" aria-label="Open menu" onClick={() => setMenu(true)}><Menu /></Button>
          </div>
          <main id="main"><Suspense fallback={<div className="mx-auto max-w-6xl space-y-3 p-6"><Skeleton className="h-9 w-48" /><Skeleton className="h-48" /></div>}><Outlet /></Suspense></main>
        </div>
        {brain && <Brain onClose={() => setBrain(false)} seed={seed} />}
      </div>
      {!brain && <Button onClick={() => open()} className="ai-fill fixed right-4 bottom-4 z-30 h-12 rounded-xl px-4 shadow-lg shadow-black/50 lg:hidden"><Sparkles />Ask AI Brain</Button>}
      <Sheet open={menu} onOpenChange={setMenu}>
        <SheetContent side="left" className="bg-sidebar p-3">
          <SheetHeader className="p-2"><SheetTitle><Logo /></SheetTitle><SheetDescription>{b.name}</SheetDescription></SheetHeader>
          <nav aria-label="Main" className="space-y-1"><Links /></nav>
        </SheetContent>
      </Sheet>
    </BrainContext>
  )
}
