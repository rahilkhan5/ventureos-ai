-- VentureOS AI schema. Safe to run more than once.
create table if not exists businesses (
  id uuid primary key default gen_random_uuid(),
  user_id text not null unique,
  name text not null,
  category text not null check (category in ('student','freelancer','startup','small_business')),
  description text not null default '',
  currency text not null default 'PKR',
  created_at timestamptz not null default now()
);
create table if not exists customers (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references businesses(id) on delete cascade,
  name text not null, email text not null default '', phone text not null default '', company text not null default '',
  stage text not null default 'lead' check (stage in ('lead','contacted','proposal','won','lost')),
  value numeric(14,2) not null default 0 check (value >= 0),
  source text not null default '', notes text not null default '',
  next_follow_up date,
  created_at timestamptz not null default now()
);
create table if not exists inquiries (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references businesses(id) on delete cascade,
  customer_id uuid not null references customers(id) on delete cascade,
  message text not null, reply text not null default '',
  status text not null default 'open' check (status in ('open','replied')),
  created_at timestamptz not null default now()
);
create table if not exists projects (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references businesses(id) on delete cascade,
  customer_id uuid references customers(id) on delete set null,
  name text not null, description text not null default '',
  status text not null default 'active' check (status in ('active','on_hold','completed')),
  deadline date,
  created_at timestamptz not null default now()
);
create table if not exists tasks (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references businesses(id) on delete cascade,
  project_id uuid not null references projects(id) on delete cascade,
  title text not null,
  status text not null default 'todo' check (status in ('todo','doing','done')),
  priority text not null default 'medium' check (priority in ('low','medium','high')),
  due_date date, is_milestone boolean not null default false,
  created_at timestamptz not null default now()
);
create table if not exists invoices (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references businesses(id) on delete cascade,
  customer_id uuid references customers(id) on delete set null,
  project_id uuid references projects(id) on delete set null,
  number text not null,
  items jsonb not null default '[]',
  total numeric(14,2) not null default 0,
  status text not null default 'draft' check (status in ('draft','sent','paid')),
  issue_date date not null, due_date date,
  created_at timestamptz not null default now(),
  unique (business_id, number)
);
create table if not exists transactions (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references businesses(id) on delete cascade,
  customer_id uuid references customers(id) on delete set null,
  project_id uuid references projects(id) on delete set null,
  invoice_id uuid unique references invoices(id) on delete set null,
  type text not null check (type in ('income','expense')),
  amount numeric(14,2) not null check (amount > 0),
  category text not null default 'General', description text not null default '',
  date date not null,
  created_at timestamptz not null default now()
);
create table if not exists campaigns (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references businesses(id) on delete cascade,
  name text not null, goal text not null default '', channel text not null default 'Instagram',
  budget numeric(14,2) not null default 0 check (budget >= 0),
  status text not null default 'planned' check (status in ('planned','active','completed')),
  start_date date, end_date date,
  created_at timestamptz not null default now()
);
create table if not exists posts (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references businesses(id) on delete cascade,
  campaign_id uuid references campaigns(id) on delete set null,
  title text not null, body text not null default '', channel text not null default 'Instagram',
  status text not null default 'draft' check (status in ('draft','scheduled','published')),
  scheduled_for date, ai_generated boolean not null default false,
  created_at timestamptz not null default now()
);
create table if not exists plans (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references businesses(id) on delete cascade,
  title text not null, idea text not null, content jsonb not null,
  created_at timestamptz not null default now()
);
create table if not exists ai_messages (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references businesses(id) on delete cascade,
  role text not null check (role in ('user','assistant')),
  agent text, content text not null, assumptions jsonb not null default '[]',
  seq bigint generated always as identity,
  created_at timestamptz not null default now()
);
create table if not exists ai_actions (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references businesses(id) on delete cascade,
  message_id uuid not null references ai_messages(id) on delete cascade,
  type text not null, payload jsonb not null,
  status text not null default 'pending' check (status in ('pending','done','rejected')),
  created_at timestamptz not null default now()
);
create table if not exists ai_usage (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references businesses(id) on delete cascade,
  created_at timestamptz not null default now()
);
create index if not exists customers_b on customers(business_id);
create index if not exists inquiries_b on inquiries(business_id);
create index if not exists projects_b on projects(business_id);
create index if not exists tasks_b on tasks(business_id, project_id);
create index if not exists transactions_b on transactions(business_id, date);
create index if not exists posts_b on posts(business_id);
create index if not exists campaigns_b on campaigns(business_id);
create index if not exists plans_b on plans(business_id);
create index if not exists messages_b on ai_messages(business_id, seq);
create index if not exists actions_m on ai_actions(message_id);
create index if not exists usage_b on ai_usage(business_id, created_at);

-- The browser never reads these tables directly; only the Express server does.
-- RLS with no policies blocks Supabase's public REST API.
alter table businesses enable row level security;
alter table customers enable row level security;
alter table inquiries enable row level security;
alter table projects enable row level security;
alter table tasks enable row level security;
alter table invoices enable row level security;
alter table transactions enable row level security;
alter table campaigns enable row level security;
alter table posts enable row level security;
alter table plans enable row level security;
alter table ai_messages enable row level security;
alter table ai_actions enable row level security;
alter table ai_usage enable row level security;
