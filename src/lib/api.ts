import { createClient } from '@supabase/supabase-js'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'

const url = import.meta.env.VITE_SUPABASE_URL, key = import.meta.env.VITE_SUPABASE_ANON_KEY
/** Null only in local development without Supabase settings. */
export const supabase = url && key ? createClient(url, key) : null

export class ApiError extends Error {
  status: number
  constructor(status: number, message: string) { super(message); this.status = status }
}

export async function api<T = any>(path: string, method = 'GET', body?: unknown): Promise<T> {
  const token = (await supabase?.auth.getSession())?.data.session?.access_token
  let r: Response
  try {
    r = await fetch('/api' + path, {
      method, body: body === undefined ? undefined : JSON.stringify(body),
      headers: { ...(body === undefined ? {} : { 'Content-Type': 'application/json' }), ...(token ? { Authorization: `Bearer ${token}` } : {}) },
    })
  } catch { throw new ApiError(0, 'No connection. Check your internet and try again.') }
  if (r.status === 204) return undefined as T
  const data = await r.json().catch(() => null)
  if (r.status === 401) void supabase?.auth.signOut({ scope: 'local' })
  if (!r.ok || data === null) throw new ApiError(r.status, data?.error ?? 'The server did not respond. Try again.')
  return data
}

export interface Rec { id: string; [k: string]: any }
export const useList = (table: string) => useQuery<Rec[]>({ queryKey: ['list', table], queryFn: () => api('/' + table) })
export const useOverview = () => useQuery<any>({ queryKey: ['overview'], queryFn: () => api('/overview') })
export const useMe = (enabled = true) => useQuery<{ business: Rec | null }>({ queryKey: ['me'], queryFn: () => api('/me'), enabled })

export function useRefresh() {
  const qc = useQueryClient()
  return () => Promise.all([qc.invalidateQueries({ queryKey: ['list'] }), qc.invalidateQueries({ queryKey: ['overview'] })])
}
/** Creates a record, or updates it when an id is given. Every module shares data, so all lists refresh. */
export function useSave(table: string) {
  const refresh = useRefresh()
  return useMutation({
    mutationFn: ({ id, ...body }: Record<string, any>) => api<Rec>(`/${table}${id ? '/' + id : ''}`, id ? 'PATCH' : 'POST', body),
    onSuccess: refresh, onError: (e) => { toast.error(e.message) },
  })
}
export function useRemove(table: string) {
  const refresh = useRefresh()
  return useMutation({
    mutationFn: (id: string) => api(`/${table}/${id}`, 'DELETE'),
    onSuccess: async () => { await refresh(); toast.success('Deleted') }, onError: (e) => { toast.error(e.message) },
  })
}
export const useDraft = <T = any,>(kind: string) =>
  useMutation<T, Error, Record<string, unknown> | void>({ mutationFn: (body) => api('/ai/draft/' + kind, 'POST', body ?? {}) })
