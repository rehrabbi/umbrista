-- 0004: bind each Idempotency-Key to the request it first came with (Task 14). A repeat with the
-- same key and the same request gets the first reply; the same key with a different request is
-- refused, so a key can never return a reply meant for other details.
--
-- `request` is an HMAC-SHA-256, in hex, of the checked request under the server's secret
-- (RATE_LIMIT_SECRET), never the request itself, so the table holds no name, phone number or email
-- address. Rows are deleted after 24 hours (server/idempotency.ts sweeps a few on each claim, and
-- the nightly job of plan Task 16 the rest). No function has written to this table before this
-- file, so it is empty and the column can be required at once.

alter table public.idempotency_keys
  add column request text not null check (request ~ '^[0-9a-f]{64}$');
