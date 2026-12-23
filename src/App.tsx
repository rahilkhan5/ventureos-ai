import type { Session } from '@supabase/supabase-js'
import { useQueryClient } from '@tanstack/react-query'
import { lazy, Suspense, useEffect, useRef, useState } from 'react'
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom'
import { Load } from '@/components/kit'
import { Shell } from '@/components/Shell'
import { supabase, useMe } from '@/lib/api'
import { BusinessContext } from '@/lib/format'
import { Auth, NewPassword } from '@/pages/Auth'
import { Onboarding } from '@/pages/Onboarding'

const Home = lazy(() => import('@/pages/Home')), Launch = lazy(() => import('@/pages/Launch')), Crm = lazy(() => import('@/pages/Crm'))
const Work = lazy(() => import('@/pages/Work')), Project = lazy(() => import('@/pages/Project')), Finance = lazy(() => import('@/pages/Finance'))
const Invoice = lazy(() => import('@/pages/Invoice')), Growth = lazy(() => import('@/pages/Growth'))
const Intelligence = lazy(() => import('@/pages/Intelligence')), SettingsPage = lazy(() => import('@/pages/Settings'))

export default function App() {
  const qc = useQueryClient(), user = useRef<string | undefined>(undefined)
  const [session, setSession] = useState<Session | null | undefined>(supabase ? undefined : null)
  const [recovering, setRecovering] = useState(false)
  useEffect(() => {
    if (!supabase) return
    const { data } = supabase.auth.onAuthStateChange((event, s) => {
      // Never show one account the cached records of another.
      if (user.current !== s?.user.id) { user.current = s?.user.id; qc.clear() }
      if (event === 'PASSWORD_RECOVERY') setRecovering(true)
      setSession(s)
    })
    return () => data.subscription.unsubscribe()
  }, [qc])
  const signedIn = !supabase || Boolean(session)
  const me = useMe(signedIn)
  if (supabase && session === undefined) return null
  if (!signedIn) return <Auth />
  if (recovering) return <NewPassword onDone={() => setRecovering(false)} />
  if (!me.data) return <div className="mx-auto max-w-xl p-6"><Load q={[me]}>{() => null}</Load></div>
  if (!me.data.business) return <Onboarding />
  return (
    <BusinessContext value={me.data.business}>
      <BrowserRouter>
        <Suspense fallback={null}>
          <Routes>
            <Route path="/invoice/:id" element={<Invoice />} />
            <Route element={<Shell />}>
              <Route index element={<Home />} /><Route path="launch" element={<Launch />} /><Route path="crm" element={<Crm />} />
              <Route path="work" element={<Work />} /><Route path="work/:id" element={<Project />} /><Route path="finance" element={<Finance />} />
              <Route path="growth" element={<Growth />} /><Route path="intelligence" element={<Intelligence />} /><Route path="settings" element={<SettingsPage />} />
              <Route path="*" element={<Navigate to="/" replace />} />
            </Route>
          </Routes>
        </Suspense>
      </BrowserRouter>
    </BusinessContext>
  )
}
