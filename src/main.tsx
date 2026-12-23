import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { Toaster } from 'sonner'
import './index.css'
import App from './App.tsx'
import { ApiError } from './lib/api'

const client = new QueryClient({ defaultOptions: { queries: { staleTime: 15_000, retry: (n, e) => n < 2 && !(e instanceof ApiError && e.status >= 400 && e.status < 500) } } })
createRoot(document.getElementById('root')!).render(
  <StrictMode><QueryClientProvider client={client}><App /><Toaster theme="dark" position="top-center" richColors /></QueryClientProvider></StrictMode>,
)
