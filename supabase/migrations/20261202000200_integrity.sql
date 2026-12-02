-- Waiver and vaccine integrity, A2 + F1 (docs/plans/2026-12-02-waiver-vaccine-integrity.md, step 5).
-- Forward-only and additive: the code deployed before it never references the new table, and the
-- new check constraint holds for every existing row (none has an agreementSha256 yet).
-- Once applied anywhere, this file must never change: add a new migration instead.

-- 1. Server-issued vaccine verifications. POST /api/v1/verify-vaccine stores what the server read
--    (clinic, three dates, confidence, provider: never the document image, never owner data) and
--    returns the id; an intake references the id instead of sending dates. A row is honoured only
--    for its own salon and sandbox, only before expires_at, and only once (consumed_at). The id is
--    128 random bits but is not a secret on its own: it works only together with the sandbox
--    cookie that received it.
create table app.vaccine_verifications (
  id text primary key check (id ~ '^vv-[0-9a-f]{32}$'),
  salon_id uuid not null references app.salons (id) on delete cascade,
  sandbox_id text not null references app.demo_sandboxes (id) on delete cascade,
  result jsonb not null check (jsonb_typeof(result) = 'object'),
  issued_at timestamptz not null,
  expires_at timestamptz not null,
  consumed_at timestamptz,
  consumed_by_public_id text
);
create index vaccine_verifications_sandbox_issued
  on app.vaccine_verifications (sandbox_id, issued_at desc);

-- 2. A stored agreement's hash is SHA-256 in lower-case hex, or absent (cards signed before A2).
alter table app.intakes add constraint intakes_waiver_agreement_sha256
  check (
    not (waiver ? 'agreementSha256')
    or coalesce(
      jsonb_typeof(waiver -> 'agreementSha256') = 'string'
        and (waiver ->> 'agreementSha256') ~ '^[0-9a-f]{64}$',
      false
    )
  );

-- 3. Row-level security on, with no policies (as for every table in app).
alter table app.vaccine_verifications enable row level security;

-- 4. No privileges for the API roles. The default privileges from the first migration already
--    ensure this; stated again so this file stands alone.
revoke all on app.vaccine_verifications from public, anon, authenticated, service_role;
