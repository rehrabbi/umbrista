-- 0001: the real tables, in public, and the role the functions use for them.
--
-- Runs as the owner role, inside one transaction (scripts/migrate.ts).
--
-- Roles: umbrista_app (the forms and the staff view, real data) and umbrista_demo (the staff demo,
-- 0002). They are created here with no password. In production the owner gives each one a password
-- out of band in Neon (plan Task 17); in tests the harness (server/test-db.ts) sets a throwaway one.
-- Roles belong to the whole server, not one database, so each is created only if it is missing.
--
-- Retention (the privacy notice): reservations and orders are deleted 30 days after their night,
-- staff sessions after 7 days and demo sessions after 2 hours, rate-limit rows after 24 hours.
-- The nightly job (plan Task 16) does the deleting; the indexes below serve it.

do $$
begin
  create role umbrista_app login;
exception when duplicate_object then null;
end
$$;

do $$
begin
  create role umbrista_demo login;
exception when duplicate_object then null;
end
$$;

-- Staff accounts, created only by the owner from the command line (plan Task 15).
create table public.staff (
  id uuid primary key default gen_random_uuid(),
  email text not null check (char_length(email) between 3 and 254),
  name text not null check (char_length(name) between 1 and 80),
  password_hash text not null,
  created_at timestamptz not null default now()
);
create unique index staff_email_key on public.staff (lower(email));

-- A table for a night. `night` is the café night (YYYY-MM-DD, café time), `arrives_at` the moment.
create table public.reservations (
  id uuid primary key default gen_random_uuid(),
  code text not null unique check (code ~ '^UMB-[23456789ABCDEFGHJKMNPQRSTVWXYZ]{6}$'),
  night date not null,
  arrives_at timestamptz not null,
  party smallint not null check (party between 1 and 8),
  name text not null check (char_length(name) between 1 and 80),
  phone text not null check (char_length(phone) between 7 and 20),
  status text not null default 'booked' check (status in ('booked', 'seated')),
  created_at timestamptz not null default now()
);
create index reservations_night_idx on public.reservations (night);

-- An order for pickup tonight. Money is in hundredths of a crown, priced by the server.
create table public.orders (
  id uuid primary key default gen_random_uuid(),
  code text not null unique check (code ~ '^UMB-[23456789ABCDEFGHJKMNPQRSTVWXYZ]{6}$'),
  night date not null,
  pickup_at timestamptz not null,
  name text not null check (char_length(name) between 1 and 80),
  phone text not null check (char_length(phone) between 7 and 20),
  total integer not null check (total >= 0),
  status text not null default 'placed' check (status in ('placed', 'ready', 'collected')),
  created_at timestamptz not null default now()
);
create index orders_night_idx on public.orders (night);

-- An order's lines: a menu item (its id), or a brewed drink (`custom`, the choice in `options`).
create table public.order_lines (
  order_id uuid not null references public.orders (id) on delete cascade,
  line smallint not null check (line between 1 and 20),
  item_id text not null check (char_length(item_id) between 1 and 40),
  name text not null check (char_length(name) between 1 and 80),
  options jsonb,
  qty smallint not null check (qty between 1 and 20),
  unit_price integer not null check (unit_price >= 0),
  primary key (order_id, line)
);

-- The list. One row per address, whatever its case.
create table public.subscribers (
  id uuid primary key default gen_random_uuid(),
  email text not null check (char_length(email) between 3 and 254),
  created_at timestamptz not null default now()
);
create unique index subscribers_email_key on public.subscribers (lower(email));

-- Server-side sessions: only the SHA-256 of the cookie's random token is kept. A staff session
-- has its staff member; a demo session has none.
create table public.sessions (
  token_hash text primary key check (token_hash ~ '^[0-9a-f]{64}$'),
  staff_id uuid references public.staff (id) on delete cascade,
  demo boolean not null default false,
  created_at timestamptz not null default now(),
  expires_at timestamptz not null,
  check ((demo and staff_id is null) or (not demo and staff_id is not null))
);
create index sessions_expires_at_idx on public.sessions (expires_at);

-- Rate limits (ruling R1): `key` is an HMAC-SHA-256 of the visitor's network address, never the
-- address itself, and the check refuses anything that is not such a hash.
create table public.rate_limits (
  key text not null check (key ~ '^[0-9a-f]{64}$'),
  bucket text not null check (bucket ~ '^[a-z][a-z0-9-]{0,39}$'),
  window_start timestamptz not null,
  count integer not null check (count >= 0),
  primary key (key, bucket)
);
create index rate_limits_window_start_idx on public.rate_limits (window_start);

-- The first reply to a request, kept by its Idempotency-Key so a repeat gets the same reply.
create table public.idempotency_keys (
  scope text not null check (scope ~ '^[a-z][a-z0-9-]{0,39}$'),
  key text not null check (char_length(key) between 8 and 100),
  status smallint,
  body jsonb,
  created_at timestamptz not null default now(),
  primary key (scope, key)
);
create index idempotency_keys_created_at_idx on public.idempotency_keys (created_at);

-- umbrista_app: the real tables, and staff accounts read-only. Nothing in demo (0002 grants it
-- none) and not schema_migrations.
grant select, insert, update, delete on
  public.reservations,
  public.orders,
  public.order_lines,
  public.subscribers,
  public.sessions,
  public.rate_limits,
  public.idempotency_keys
to umbrista_app;
grant select on public.staff to umbrista_app;
