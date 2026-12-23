# VentureOS AI

**Think. Plan. Execute. Grow.**

One workspace where students, freelancers, founders and small businesses plan, sell, deliver and track money. A central AI Brain reads the stored business records, prepares the work, and saves nothing until the user confirms it.

**Live demo:** https://ventureos-ai-kappa.vercel.app

Built for **CODE STORM 2026**, track *Future of Work & Entrepreneurship*, by Shehzal Ijaz (solo).

## Modules

| Module | What it does |
|---|---|
| VentureLaunch | Scores a business idea, writes the plan, estimates a budget, builds a roadmap |
| VentureCRM | Leads, sales pipeline, inquiries, AI reply drafts, follow-up suggestions |
| VentureWork | Projects, tasks, milestones, deadlines, AI task plans and prioritisation |
| VentureFinance | Income, expenses, printable invoices, profit and loss, cash flow |
| VentureGrowth | AI post writing, content calendar, campaigns, engagement ideas |
| VentureIntelligence | Performance figures, risk detection, AI insights and recommendations |

The modules share one database. For example, marking an invoice as paid records the income, which updates the cash flow, the home page and the risks.

## AI Brain

1. The server sends Gemini the request, a snapshot of the user's own records, and a fixed list of 10 allowed actions.
2. Gemini answers as one of three agents (Business, Operations, Finance & Growth) and may propose actions through function calling.
3. The server validates every proposal and stores it as pending.
4. The user confirms or dismisses it. Only a confirmed action runs, once, inside a database transaction.

The agents share one model. If Gemini is overloaded, the server tries the next model in its list. Each has its own role and its own set of actions. AI estimates are listed separately from recorded data. The AI cannot browse the web, so market and competitor notes are estimates to verify.

## Stack

React, TypeScript, Tailwind CSS, shadcn/ui, Recharts, Node.js, Express, PostgreSQL, Supabase Auth, Google Gemini API, Vercel.

## Run locally

Needs Node.js 22.

```bash
npm install
cp .env.example .env
npm run dev
```

Open http://localhost:5173. With an empty `.env` the app uses an embedded local database and skips sign in, so everything except AI works at once. Add `GEMINI_API_KEY` for the AI features.

```bash
npm test        # API tests
npm run build   # type check and production build
```

## Deploy

1. **Supabase:** create a project, open the SQL Editor, and run `supabase/schema.sql`.
2. **Vercel:** import this repository and add these environment variables:

| Variable | Where to find it |
|---|---|
| `GEMINI_API_KEY` | https://aistudio.google.com/apikey |
| `DATABASE_URL` | Supabase, Connect, Transaction pooler (port 6543) |
| `VITE_SUPABASE_URL` | Supabase project API settings |
| `VITE_SUPABASE_ANON_KEY` | Supabase project API settings, anon or publishable key |

3. In Supabase, Authentication, URL Configuration: set the Site URL to the Vercel address.

Variables that start with `VITE_` are built into the page, so redeploy after changing them.

## Security notes

- The Gemini key and the database address stay on the server.
- Every query is limited to the signed in user's business. Row level security blocks direct access through the public Supabase API.
- Without `DATABASE_CA`, the database connection is encrypted but the server certificate is not verified. Set it to the Supabase CA certificate for strict checking.
- AI use is limited to 60 requests per hour for each account.

## AI disclosure

Claude Code (Anthropic) was used to write the code of this project. The running application uses the Google Gemini API for its AI features. Sample records are fictional.
