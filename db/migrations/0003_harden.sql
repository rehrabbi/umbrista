-- 0003: defence in depth for the schema and the two roles. 0001 and 0002 are applied and never
-- edited, so this is a file of its own. Runs as the owner role, inside one transaction.

-- A function the owner creates from now on is not executable by everyone (PUBLIC) until it is
-- granted, as demo_session is in 0002. Without IN SCHEMA on purpose: the EXECUTE that PUBLIC gets
-- on new functions is a global default, and a per-schema ALTER DEFAULT PRIVILEGES can only add to
-- the global defaults, never take them away, so the IN SCHEMA public form would change nothing.
-- It applies to objects the role running this (the owner) creates.
alter default privileges revoke execute on functions from public;

-- Only the owner creates objects in public. Postgres 15 and later already default to this; it is
-- stated here so an older server or a changed default cannot widen it.
revoke create on schema public from public;

-- The app and demo roles hold no power beyond their grants: no superuser, no creating databases or
-- roles, no bypassing row security. 0001 created them that way. Each attribute is cleared only if
-- it is set, because changing one needs the owner to hold it (Postgres 16), and Neon's owner role
-- is not a superuser: an unconditional "nosuperuser" would fail there even when nothing changes.
-- If an attribute is set and the owner cannot clear it, this fails loudly, as it should.
do $$
declare
  r record;
begin
  for r in
    select rolname, rolsuper, rolcreatedb, rolcreaterole, rolbypassrls
    from pg_roles
    where rolname in ('umbrista_app', 'umbrista_demo')
  loop
    if r.rolsuper then execute format('alter role %I nosuperuser', r.rolname); end if;
    if r.rolcreatedb then execute format('alter role %I nocreatedb', r.rolname); end if;
    if r.rolcreaterole then execute format('alter role %I nocreaterole', r.rolname); end if;
    if r.rolbypassrls then execute format('alter role %I nobypassrls', r.rolname); end if;
  end loop;
end
$$;
