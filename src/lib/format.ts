import { createContext, useContext } from 'react'
import type { Rec } from './api'

export const BusinessContext = createContext<Rec>({ id: '' })
export const useBusiness = () => useContext(BusinessContext)
export const useMoney = () => {
  const { currency = 'PKR' } = useBusiness()
  return (n: number) => `${n < 0 ? '-' : ''}${currency} ${Math.abs(n).toLocaleString('en-US', { minimumFractionDigits: Number.isInteger(n) ? 0 : 2, maximumFractionDigits: 2 })}`
}
export const today = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Karachi' }).format(new Date())
export const day = (d?: string | null) => d ? new Date(d + 'T00:00:00').toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: d.slice(0, 4) === today().slice(0, 4) ? undefined : 'numeric' }) : ''
export const monthName = (m: string) => new Date(m + '-01T00:00:00').toLocaleDateString('en-GB', { month: 'short' })
export const label = (s: string) => { const t = s.replaceAll('_', ' '); return t[0].toUpperCase() + t.slice(1) }
export const copy = (text: string) => navigator.clipboard.writeText(text)
