-- Phase 4a-1: accounts and sessions (docs/plans/2026-12-02-phase-4a-auth.md, step 4).
-- Forward-only and additive: the code deployed before 4a never references these tables.
-- Once applied anywhere, this file must never change: add a new migration instead.

-- 1. Users. The id is the identity provider's user id (Supabase Auth's auth.users.id). No
--    foreign key to auth.users: a plain Postgres (CI, local) has no auth schema, and the server
--    talks to the provider only through its port.
create table app.users (
  id uuid primary key,
  email text not null check (email = lower(email) and length(email) between 3 and 320),
  created_at timestamptz not null default now(),
  last_sign_in_at timestamptz not null default now()
);
-- Not unique: the provider's id is the identity, the email is only what we show.
create index users_email on app.users (email);

-- 2. Sessions, keyed by sha256(cookie token) in hex. The cookie token itself is never stored.
create table app.sessions (
  id text primary key check (id ~ '^[0-9a-f]{64}$'),
  user_id uuid not null references app.users (id) on delete cascade,
  created_at timestamptz not null default now(),
  last_seen_at timestamptz not null default now(),
  expires_at timestamptz not null
);
create index sessions_user_created on app.sessions (user_id, created_at desc);
create index sessions_expires_at on app.sessions (expires_at);

-- 3. Fixed-window counters for the sign-in routes. Keys are "<kind>:<hash prefix>": no raw email
--    or IP address is stored. Rows older than a day are deleted on sign-in.
create table app.rate_limits (
  key text primary key check (length(key) <= 100),
  window_start timestamptz not null,
  count integer not null check (count >= 0)
);

-- 4. Row-level security on, with no policies (as for every table in app).
alter table app.users enable row level security;
alter table app.sessions enable row level security;
alter table app.rate_limits enable row level security;

-- 5. No privileges for the API roles. The default privileges from the first migration already
--    ensure this; stated again so this file stands alone.
revoke all on app.users, app.sessions, app.rate_limits
  from public, anon, authenticated, service_role;
