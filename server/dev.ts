import 'dotenv/config'
const { app } = await import('./app.js')
const { getDb } = await import('./db.js')
await getDb()
app.listen(8787, '127.0.0.1', () => {
  console.log('API on http://localhost:8787')
  if (!process.env.DATABASE_URL) console.log('DATABASE_URL is empty: using the embedded local database in .local-db')
  if (!process.env.VITE_SUPABASE_URL) console.log('VITE_SUPABASE_URL is empty: sign in is skipped for local development')
  if (!process.env.GEMINI_API_KEY) console.log('GEMINI_API_KEY is empty: AI features will return an error')
})
