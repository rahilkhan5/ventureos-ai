import type { NextFunction, Request, Response } from 'express'
import { ZodError } from 'zod'
import { getDb, isProduction, type Row } from './db.js'

export class HttpError extends Error {
  status: number
  constructor(status: number, message: string) { super(message); this.status = status }
}

export const today = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Karachi' }).format(new Date())
export const addDays = (date: string, n: number) => {
  const d = new Date(date + 'T00:00:00Z')
  d.setUTCDate(d.getUTCDate() + n)
  return d.toISOString().slice(0, 10)
}

/** Verifies the Supabase session. Without Supabase settings, local development uses one fixed user. */
export async function auth(req: Request, res: Response, next: NextFunction) {
  const url = process.env.VITE_SUPABASE_URL, key = process.env.VITE_SUPABASE_ANON_KEY
  if (!url || !key) {
    if (isProduction()) throw new HttpError(503, 'Sign in is not configured on this server.')
    res.locals.userId = 'local-dev-user'
    return next()
  }
  const token = req.headers.authorization?.replace(/^Bearer /, '')
  if (!token) throw new HttpError(401, 'Sign in to continue.')
  const r = await fetch(`${url}/auth/v1/user`, { headers: { apikey: key, Authorization: `Bearer ${token}` } })
  if (r.status >= 500) throw new HttpError(503, 'The sign in service is not responding. Try again.')
  if (!r.ok) throw new HttpError(401, 'Your session expired. Sign in again.')
  res.locals.userId = ((await r.json()) as { id: string }).id
  next()
}

export async function business(_req: Request, res: Response, next: NextFunction) {
  const db = await getDb()
  const [b] = await db.query('select * from businesses where user_id = $1', [res.locals.userId])
  if (!b) throw new HttpError(409, 'Set up your business first.')
  res.locals.business = b
  next()
}
export const biz = (res: Response) => res.locals.business as Row

export function onError(err: any, _req: Request, res: Response, _next: NextFunction) {
  if (err instanceof ZodError) {
    const i = err.issues[0]
    return void res.status(400).json({ error: `${i.path.join('.') || 'Request'}: ${i.message}` })
  }
  if (err instanceof HttpError) return void res.status(err.status).json({ error: err.message })
  if (err?.type === 'entity.parse.failed') return void res.status(400).json({ error: 'The request was not valid JSON.' })
  if (err?.type === 'entity.too.large') return void res.status(413).json({ error: 'That is too much text. Shorten it and try again.' })
  if (err?.code === '23505') return void res.status(409).json({ error: 'That record already exists.' })
  console.error(err)
  res.status(500).json({ error: 'Something failed on the server. Try again.' })
}
