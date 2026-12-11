-- 0002: the staff demo's own dataset, in the schema demo, and the role that may use only it.
--
-- A demo session reads and changes only these tables. umbrista_demo has no privilege on any table
-- in public, so even a bug in a staff function cannot show real data in a demo session; the one
-- thing it may read there is whether its own session is live, through demo_session below.
-- umbrista_app has no privilege here, so a real staff session never sees demo rows.
-- The demo data is re-seeded nightly (plan Task 16).

create schema demo;
revoke all on schema demo from public;

-- The same shape as the real tables: columns, defaults, checks and indexes.
create table demo.reservations (like public.reservations including all);
create table demo.orders (like public.orders including all);
create table demo.order_lines (like public.order_lines including all);
alter table demo.order_lines
  add foreign key (order_id) references demo.orders (id) on delete cascade;
create table demo.subscribers (like public.subscribers including all);

grant usage on schema demo to umbrista_demo;
grant select, insert, update, delete on
  demo.reservations,
  demo.orders,
  demo.order_lines,
  demo.subscribers
to umbrista_demo;

-- Whether a token hash is a live demo session. Runs with the owner's rights (SECURITY DEFINER), so
-- umbrista_demo can ask without any privilege on public.sessions; it answers only yes or no, and
-- only for demo sessions. The search_path is fixed so the function cannot be pointed elsewhere.
create function public.demo_session(token_hash text)
returns boolean
language sql
stable
security definer
set search_path = pg_catalog, pg_temp
as $$
  select exists (
    select 1
    from public.sessions s
    where s.token_hash = $1
      and s.demo
      and s.expires_at > now()
  )
$$;
revoke all on function public.demo_session(text) from public;
grant execute on function public.demo_session(text) to umbrista_demo;
