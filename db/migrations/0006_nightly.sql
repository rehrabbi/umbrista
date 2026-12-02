-- 0006: the nightly job's grants, and the demo role narrowed (Task 16, review M7).
--
-- The nightly job (api/cron/nightly.ts) never uses the owner's credentials. It re-seeds the demo
-- as umbrista_demo, which deletes and inserts in demo (0002 gave it both), and deletes expired real
-- data as umbrista_app. 0001 already gave umbrista_app DELETE on public.reservations, orders,
-- sessions, rate_limits and idempotency_keys, all the job needs, so nothing is granted to it here.
--
-- 0001 also gave umbrista_app DELETE on public.subscribers and public.order_lines, which nothing
-- uses: no function deletes a sign-up (the list is kept until someone asks, and the owner handles
-- that by hand), and an order's lines go only through the foreign key's ON DELETE CASCADE, which
-- Postgres runs with the rights of the lines table's owner, not the caller's. Both are revoked, so a
-- bug in a delete the app does make can never empty the list.
--
-- umbrista_demo had table-wide UPDATE on the four demo tables (0002). The seed only deletes and
-- inserts, and a demo session only changes a status, so, as 0005 did for umbrista_app on the real
-- tables, its UPDATE on demo.reservations and demo.orders is narrowed to the status and its who and
-- when, and taken away on demo.order_lines and demo.subscribers, which nothing updates.
--
-- Migrations only go forward (there are no down files). Undoing this one is a new migration that
-- grants umbrista_app DELETE on public.subscribers and public.order_lines and umbrista_demo
-- table-wide UPDATE on the four demo tables again. Rolling the code back without that is safe: no
-- older code deletes from those two tables or updates any other column of a demo table.

revoke delete on public.subscribers, public.order_lines from umbrista_app;

revoke update on demo.reservations, demo.orders, demo.order_lines, demo.subscribers from umbrista_demo;
grant update (status, status_changed_at, status_changed_by) on demo.reservations, demo.orders to umbrista_demo;
