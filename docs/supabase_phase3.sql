create table if not exists public.escrow_milestones (
  id uuid primary key default gen_random_uuid(),
  order_id text not null unique,
  gross_amount numeric(12, 2) not null default 0,
  platform_fee_rate numeric(4, 3) not null default 0.1,
  provider_payout_rate numeric(4, 3) not null default 0.9,
  platform_fee numeric(12, 2) not null default 0,
  net_provider_total numeric(12, 2) not null default 0,
  current_stage text not null default 'reserva_custodia',
  current_status text not null default 'aguardando_inicio',
  released_share numeric(5, 4) not null default 0,
  released_to_provider numeric(12, 2) not null default 0,
  held_in_escrow numeric(12, 2) not null default 0,
  milestones jsonb not null default '[]'::jsonb,
  updated_at timestamptz not null default now()
);

create table if not exists public.reputation_reviews (
  id uuid primary key default gen_random_uuid(),
  provider_id text,
  provider_name text,
  order_id text,
  previous_rating numeric(4, 2) not null default 4.7,
  new_rating numeric(4, 2),
  updated_rating numeric(4, 2) not null default 4.7,
  completed_jobs integer not null default 0,
  disputes integer not null default 0,
  reputation_score integer not null default 80,
  gross_amount numeric(12, 2) not null default 0,
  platform_fee_rate numeric(4, 3) not null default 0.1,
  provider_payout_rate numeric(4, 3) not null default 0.9,
  platform_fee numeric(12, 2) not null default 0,
  provider_payout numeric(12, 2) not null default 0,
  notes text default '',
  created_at timestamptz not null default now()
);

create index if not exists idx_escrow_milestones_order_id on public.escrow_milestones(order_id);
create index if not exists idx_reputation_reviews_provider_id on public.reputation_reviews(provider_id);
