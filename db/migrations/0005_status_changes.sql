-- 0005: who changed a record's status, and when (Task 15, the staff view).
--
-- A staff member marks a table seated or an order ready or collected. The change is written in
-- one statement with the moment and the staff member, and kept as long as the record itself (30
-- days after its night, like the rest of the row). Deleting a staff account keeps the record and
-- forgets who changed it.
--
-- The demo copies get the same two columns so they keep the real tables' shape; there
-- `status_changed_by` stays empty, with no foreign key out of the demo schema.
--
-- Migrations only go forward (there are no down files). Undoing this one is a new migration that
-- drops the four columns and either grants umbrista_app table-wide UPDATE again or leaves it
-- narrowed. Rolling the code back without that is safe: the columns are nullable and no older code
-- updates these tables.

alter table public.reservations
  add column status_changed_at timestamptz,
  add column status_changed_by uuid references public.staff (id) on delete set null;

alter table public.orders
  add column status_changed_at timestamptz,
  add column status_changed_by uuid references public.staff (id) on delete set null;

alter table demo.reservations
  add column status_changed_at timestamptz,
  add column status_changed_by uuid;

alter table demo.orders
  add column status_changed_at timestamptz,
  add column status_changed_by uuid;

-- umbrista_app may change only the status and its who and when on these two tables. 0001 gave it
-- UPDATE on every column; the functions only ever insert reservations and orders, so the table-wide
-- grant is narrowed to these three columns.
revoke update on public.reservations, public.orders from umbrista_app;
grant update (status, status_changed_at, status_changed_by) on public.reservations, public.orders to umbrista_app;
