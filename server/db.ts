import { readFile } from 'node:fs/promises'
import pg from 'pg'

export type Row = Record<string, any>
export type Query = <T = Row>(sql: string, params?: unknown[]) => Promise<T[]>
export interface Db { query: Query; tx<T>(fn: (q: Query) => Promise<T>): Promise<T> }

const DATE = 1082, NUMERIC = 1700, BIGINT = 20

function postgres(url: string): Db {
  pg.types.setTypeParser(DATE, (v) => v)
  pg.types.setTypeParser(NUMERIC, Number)
  pg.types.setTypeParser(BIGINT, Number)
  const local = /@(localhost|127\.0\.0\.1)/.test(url)
  const ca = process.env.DATABASE_CA
  const pool = new pg.Pool({
    connectionString: url, max: 3, idleTimeoutMillis: 10_000,
    ssl: local ? undefined : ca ? { ca } : { rejectUnauthorized: false },
  })
  pool.on('error', (e) => console.error('Idle database connection failed:', e.message))
  return {
    query: async (sql, params) => (await pool.query(sql, params as any[])).rows as any,
    async tx(fn) {
      const c = await pool.connect()
      try {
        await c.query('begin')
        const out = await fn(async (s, p) => (await c.query(s, p as any[])).rows as any)
        await c.query('commit')
        return out
      } catch (e) {
        await c.query('rollback').catch(() => {})
        throw e
      } finally { c.release() }
    },
  }
}

/** Embedded Postgres for local development and tests. */
export async function embedded(dir?: string): Promise<Db> {
  const name = '@electric-sql/pglite'
  const { PGlite } = (await import(name)) as typeof import('@electric-sql/pglite')
  const parsers = { [DATE]: (v: string) => v, [NUMERIC]: Number, [BIGINT]: Number }
  const lite = new PGlite({ dataDir: dir, parsers })
  await lite.exec(await readFile(new URL('../supabase/schema.sql', import.meta.url), 'utf8'))
  return {
    query: async (sql, params) => (await lite.query(sql, params as any[])).rows as any,
    tx: (fn) => lite.transaction((t) => fn(async (s, p) => (await t.query(s, p as any[])).rows as any)),
  }
}

let current: Promise<Db> | undefined
export const isProduction = () => Boolean(process.env.VERCEL) || process.env.NODE_ENV === 'production'
export function getDb(): Promise<Db> {
  if (!current) {
    const url = process.env.DATABASE_URL
    if (url) current = Promise.resolve(postgres(url))
    else if (isProduction()) return Promise.reject(new Error('DATABASE_URL is not set'))
    else current = embedded('./.local-db')
  }
  return current
}
export const setDb = (db: Db) => { current = Promise.resolve(db) }
