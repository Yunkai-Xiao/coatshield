-- Phase 3a: the app schema (docs/plans/2026-12-01-phase-3-database.md, step 5).
-- Forward-only. Once applied anywhere, this file must never change: add a new migration instead.
-- Run by scripts/db/migrate.ts inside one transaction, after it has created app.schema_migrations.

-- 1. Supabase's API roles. On Supabase they exist already (no-op); on a plain Postgres they are
--    created without login, so the same grants and the same security test run everywhere.
do $$
declare
  role_name text;
begin
  foreach role_name in array array['anon', 'authenticated', 'service_role'] loop
    if not exists (select 1 from pg_roles where rolname = role_name) then
      execute format('create role %I nologin', role_name);
    end if;
  end loop;
end
$$;

-- 2. The schema. Not exposed by Supabase's Data API (only listed schemas are).
create schema if not exists app;
revoke all on schema app from public, anon, authenticated, service_role;

-- 3. Salons. The demo salon is an ordinary row (is_demo = true).
create table app.salons (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique
    check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$' and length(slug) <= 60),
  name text not null,
  city text not null,
  address text not null,
  phone text not null,
  currency text not null check (currency in ('CAD', 'USD')),
  demat_rate_per_15_min numeric(8, 2) not null check (demat_rate_per_15_min >= 0),
  cancellation_hours integer not null check (cancellation_hours >= 0),
  no_show_fee_percent integer not null check (no_show_fee_percent between 0 and 100),
  senior_surcharge numeric(8, 2) not null check (senior_surcharge >= 0),
  three_strike_matting_rule boolean not null,
  languages text[] not null
    check (cardinality(languages) >= 1 and languages <@ array['en', 'zh', 'ja', 'ko']::text[]),
  plan text not null default 'free',
  is_demo boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 4. Demo sandboxes: one row per visitor cookie, keyed by sha256(cookie value) in hex.
create table app.demo_sandboxes (
  id text primary key check (id ~ '^[0-9a-f]{64}$'),
  salon_id uuid not null references app.salons (id) on delete cascade,
  salon_overrides jsonb not null default '{}'::jsonb
    check (jsonb_typeof(salon_overrides) = 'object'),
  issued_at timestamptz not null,
  expires_at timestamptz not null,
  updated_at timestamptz not null default now()
);
create index demo_sandboxes_expires_at on app.demo_sandboxes (expires_at);
create index demo_sandboxes_salon_updated on app.demo_sandboxes (salon_id, updated_at);

-- 5. Intakes. sandbox_id null = the salon's shared rows (for the demo salon: the seed cards);
--    sandbox_id set = rows private to that sandbox (deleted with it).
create table app.intakes (
  id uuid primary key default gen_random_uuid(),
  salon_id uuid not null references app.salons (id) on delete cascade,
  sandbox_id text references app.demo_sandboxes (id) on delete cascade,
  public_id text not null check (public_id ~ '^cs-[a-z0-9]{1,16}$'),
  source text not null default 'intake_form' check (source in ('intake_form', 'seed')),
  external_ref text,
  status text not null check (status in ('pending', 'approved', 'quiet_slot', 'call_needed')),
  client_locale text not null check (client_locale in ('en', 'zh', 'ja', 'ko')),
  owner_name text not null,
  owner_phone text not null,
  owner_email text not null,
  preferred_date text not null,
  pet_name text not null,
  pet_breed text not null,
  pet_weight_lbs double precision not null,
  pet_age_years double precision not null,
  weeks_since_last_groom double precision not null,
  brush_frequency text not null check (brush_frequency in ('daily', 'weekly', 'rarely')),
  coat_photo_url text not null,
  assessment jsonb not null,
  temperament jsonb not null,
  style_spec jsonb not null,
  vaccine jsonb not null,
  waiver jsonb not null,
  internal_groomer_note text,
  payload_bytes integer not null check (payload_bytes >= 0),
  created_at timestamptz not null,
  updated_at timestamptz not null default now()
);
create unique index intakes_shared_public_id on app.intakes (salon_id, public_id)
  where sandbox_id is null;
create unique index intakes_sandbox_public_id on app.intakes (sandbox_id, public_id)
  where sandbox_id is not null;
create index intakes_scope_created on app.intakes (salon_id, sandbox_id, created_at desc);

-- 6. Row-level security on, with no policies: nothing is readable or writable through the API
--    roles. Our server connects as the owner and is the only reader and writer.
alter table app.salons enable row level security;
alter table app.demo_sandboxes enable row level security;
alter table app.intakes enable row level security;
alter table app.schema_migrations enable row level security;

-- 7. No privileges for anyone but the owner, now or for tables added later by the owner.
revoke all on all tables in schema app from public, anon, authenticated, service_role;
alter default privileges in schema app
  revoke all on tables from public, anon, authenticated, service_role;

-- 8.
comment on schema app is
  'CoatShield server-only data. Never add this schema to the Supabase Data API''s exposed schemas.';
