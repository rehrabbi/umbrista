import pg from 'pg'
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest'
import { migrate } from '../scripts/migrate.js'
import { SKIP_MESSAGE, createTestDatabase, sqlState, suiteName, testDatabaseUrl, type TestDatabase, type TestRole } from './test-db.js'

const PERMISSION_DENIED = '42501'
const MIGRATIONS = [
  '0001_init.sql',
  '0002_demo.sql',
  '0003_harden.sql',
  '0004_idempotency_request.sql',
  '0005_status_changes.sql',
  '0006_nightly.sql',
]
const PUBLIC_TABLES = ['idempotency_keys', 'order_lines', 'orders', 'rate_limits', 'reservations', 'sessions', 'staff', 'subscribers']
const DEMO_TABLES = ['order_lines', 'orders', 'reservations', 'subscribers']
/** The real tables the nightly job deletes from, as umbrista_app: the only ones it may delete from. */
const NIGHTLY_DELETES = ['idempotency_keys', 'orders', 'rate_limits', 'reservations', 'sessions']

/** A made-up token hash: 64 hex digits. */
const hash = (n: number): string => n.toString(16).padStart(64, '0')

describe('the test database harness', () => {
  it('refuses any database that is not on this machine', () => {
    vi.stubEnv('TEST_DATABASE_URL', 'postgres://postgres:secret@db.example.com:5432/umbrista')
    expect(() => testDatabaseUrl()).toThrow(/localhost/)
    vi.stubEnv('TEST_DATABASE_URL', 'postgres://postgres:secret@10.0.0.5:5432/umbrista')
    expect(() => testDatabaseUrl()).toThrow(/localhost/)
    vi.stubEnv('TEST_DATABASE_URL', 'postgres://postgres:secret@127.0.0.1:5432/umbrista')
    expect(testDatabaseUrl()).toBe('postgres://postgres:secret@127.0.0.1:5432/umbrista')
    vi.unstubAllEnvs()
  })

  it('refuses a local URL whose parameters would send the connection elsewhere', () => {
    for (const query of ['?host=db.example.com', '?hostaddr=10.0.0.5', '?sslmode=disable&HOST=db.example.com']) {
      vi.stubEnv('TEST_DATABASE_URL', `postgres://postgres:secret@localhost:5432/umbrista${query}`)
      expect(() => testDatabaseUrl(), query).toThrow(/host/)
    }
    vi.stubEnv('TEST_DATABASE_URL', 'postgres://postgres:secret@localhost:5432/umbrista?sslmode=disable')
    expect(testDatabaseUrl()).toBe('postgres://postgres:secret@localhost:5432/umbrista?sslmode=disable')
    vi.unstubAllEnvs()
  })
})

const url = testDatabaseUrl()
if (!url) console.warn(SKIP_MESSAGE)

describe.skipIf(!url)(suiteName('migrations', url), () => {
  let db: TestDatabase
  const clients: pg.Client[] = []

  /** A client connected to the test database as `role`. */
  async function as(role: TestRole): Promise<pg.Client> {
    const client = new pg.Client({ connectionString: db.url(role) })
    await client.connect()
    clients.push(client)
    return client
  }

  beforeAll(async () => {
    db = await createTestDatabase()
  }, 60_000)

  afterAll(async () => {
    await Promise.all(clients.map((client) => client.end()))
    await db?.drop()
  })

  it('apply to an empty database in order, each recorded in schema_migrations', async () => {
    expect(db.applied).toEqual(MIGRATIONS)
    const { rows } = await db.owner.query<{ name: string }>('select name from public.schema_migrations order by name')
    expect(rows.map((row) => row.name)).toEqual(MIGRATIONS)
  })

  it('are re-runnable: a second run applies nothing and changes nothing', async () => {
    expect(await migrate(db.owner)).toEqual([])
    const { rows } = await db.owner.query<{ count: string }>('select count(*) from public.schema_migrations')
    expect(rows[0]?.count).toBe(String(MIGRATIONS.length))
  })

  it('create the real tables in public and the demo tables in demo', async () => {
    const { rows } = await db.owner.query<{ schema: string; name: string }>(
      `select table_schema as schema, table_name as name from information_schema.tables
       where table_schema in ('public', 'demo') and table_name <> 'schema_migrations'
       order by table_schema, table_name`,
    )
    expect(rows.filter((row) => row.schema === 'public').map((row) => row.name)).toEqual(PUBLIC_TABLES)
    expect(rows.filter((row) => row.schema === 'demo').map((row) => row.name)).toEqual(DEMO_TABLES)
  })

  it('let umbrista_demo use the demo tables and read nothing real', async () => {
    const demo = await as('umbrista_demo')
    for (const table of DEMO_TABLES) {
      await expect(demo.query(`select * from demo.${table}`)).resolves.toBeDefined()
    }
    for (const table of PUBLIC_TABLES) {
      expect(await sqlState(demo.query(`select * from public.${table}`)), table).toBe(PERMISSION_DENIED)
    }
    expect(await sqlState(demo.query('select * from public.schema_migrations'))).toBe(PERMISSION_DENIED)
  })

  it('let umbrista_app use the real tables and nothing in demo', async () => {
    const app = await as('umbrista_app')
    for (const table of PUBLIC_TABLES) {
      await expect(app.query(`select * from public.${table}`)).resolves.toBeDefined()
    }
    for (const table of DEMO_TABLES) {
      expect(await sqlState(app.query(`select * from demo.${table}`)), table).toBe(PERMISSION_DENIED)
    }
    expect(await sqlState(app.query("select public.demo_session('x')"))).toBe(PERMISSION_DENIED)
  })

  it('let umbrista_demo run nothing in public, not even demo_session, while the function still answers for its owner', async () => {
    const { rows } = await db.owner.query<{ id: string }>(
      `insert into public.staff (email, name, password_hash) values ('teo@example.com', 'Teo', 'x') returning id`,
    )
    await db.owner.query(
      `insert into public.sessions (token_hash, staff_id, demo, expires_at) values
         ($1, null, true, now() + interval '2 hours'),
         ($2, null, true, now() - interval '1 minute'),
         ($3, $4, false, now() + interval '7 days')`,
      [hash(1), hash(2), hash(3), rows[0]?.id],
    )
    const demo = await as('umbrista_demo')
    expect(await sqlState(demo.query('select public.demo_session($1)', [hash(1)]))).toBe(PERMISSION_DENIED)
    const { rows: grants } = await db.owner.query<{ app: boolean; demo: boolean }>(
      `select has_function_privilege('umbrista_app', 'public.demo_session(text)', 'EXECUTE') as app,
              has_function_privilege('umbrista_demo', 'public.demo_session(text)', 'EXECUTE') as demo`,
    )
    expect(grants[0]).toEqual({ app: false, demo: false })
    // The function itself is unchanged: live demo sessions only.
    const live = async (token: string) =>
      (await db.owner.query<{ live: boolean }>('select public.demo_session($1) as live', [token])).rows[0]?.live
    expect(await live(hash(1))).toBe(true)
    expect(await live(hash(2))).toBe(false)
    expect(await live(hash(3))).toBe(false)
    expect(await live(hash(4))).toBe(false)
  })

  it('keep the real and demo tables apart: a real row never shows in demo', async () => {
    await db.owner.query(
      `insert into public.subscribers (email) values ('real@example.com')`,
    )
    const demo = await as('umbrista_demo')
    const { rows } = await demo.query('select * from demo.subscribers')
    expect(rows).toEqual([])
  })

  it('give the app and demo roles no superuser, database, role or row-security rights', async () => {
    const { rows } = await db.owner.query(
      `select rolname, rolsuper, rolcreatedb, rolcreaterole, rolbypassrls from pg_roles
       where rolname in ('umbrista_app', 'umbrista_demo') order by rolname`,
    )
    expect(rows).toEqual(
      ['umbrista_app', 'umbrista_demo'].map((rolname) => ({
        rolname,
        rolsuper: false,
        rolcreatedb: false,
        rolcreaterole: false,
        rolbypassrls: false,
      })),
    )
  })

  it('let no one but the owner create objects in public', async () => {
    const { rows } = await db.owner.query<{ app: boolean; demo: boolean }>(
      `select has_schema_privilege('umbrista_app', 'public', 'CREATE') as app,
              has_schema_privilege('umbrista_demo', 'public', 'CREATE') as demo`,
    )
    expect(rows[0]).toEqual({ app: false, demo: false })
  })

  it('record who changed a status and when, in the real tables and the demo copies', async () => {
    const { rows } = await db.owner.query<{ schema: string; table: string; column: string; type: string }>(
      `select table_schema as schema, table_name as table, column_name as column, data_type as type
       from information_schema.columns
       where table_name in ('reservations', 'orders') and column_name like 'status_changed_%'
       order by table_schema, table_name, column_name`,
    )
    expect(rows).toEqual(
      ['demo', 'public'].flatMap((schema) =>
        ['orders', 'reservations'].flatMap((table) => [
          { schema, table, column: 'status_changed_at', type: 'timestamp with time zone' },
          { schema, table, column: 'status_changed_by', type: 'uuid' },
        ]),
      ),
    )
  })

  it('let umbrista_app change only the status and its who and when on reservations and orders', async () => {
    const { rows: staff } = await db.owner.query<{ id: string }>(
      `insert into public.staff (email, name, password_hash) values ('mara@example.com', 'Mara', 'x') returning id`,
    )
    const { rows: booked } = await db.owner.query<{ id: string }>(
      `insert into public.reservations (code, night, arrives_at, party, name, phone)
       values ('UMB-SEAT22', '2026-12-01', '2026-12-01T21:00:00Z', 2, 'Ines', '912345678') returning id`,
    )
    const id = booked[0]?.id
    const app = await as('umbrista_app')
    await expect(
      app.query(
        `update public.reservations set status = 'seated', status_changed_at = now(), status_changed_by = $2 where id = $1`,
        [id, staff[0]?.id],
      ),
    ).resolves.toMatchObject({ rowCount: 1 })
    for (const change of ["name = 'Teo'", "party = 3", "night = '2026-12-02'"]) {
      expect(await sqlState(app.query(`update public.reservations set ${change} where id = $1`, [id])), change).toBe(PERMISSION_DENIED)
    }
    expect(await sqlState(app.query(`update public.orders set total = 0`))).toBe(PERMISSION_DENIED)

    // Deleting the staff member keeps the record and forgets who changed it.
    await db.owner.query('delete from public.staff where id = $1', [staff[0]?.id])
    const { rows } = await db.owner.query('select status, status_changed_by from public.reservations where id = $1', [id])
    expect(rows).toEqual([{ status: 'seated', status_changed_by: null }])
  })

  it('let umbrista_demo change only the status and its who and when in demo, and delete and insert there', async () => {
    const { rows: booked } = await db.owner.query<{ id: string }>(
      `insert into demo.reservations (code, night, arrives_at, party, name, phone)
       values ('UMB-DEMRA2', '2026-12-01', '2026-12-01T21:30:00Z', 2, 'Ada Morrow', '555-0101') returning id`,
    )
    const id = booked[0]?.id
    const demo = await as('umbrista_demo')
    await expect(
      demo.query(`update demo.reservations set status = 'seated', status_changed_at = now(), status_changed_by = null where id = $1`, [id]),
    ).resolves.toMatchObject({ rowCount: 1 })
    for (const change of ["name = 'Teo'", 'party = 3', "night = '2026-12-02'", "code = 'UMB-DEMRB3'"]) {
      expect(await sqlState(demo.query(`update demo.reservations set ${change} where id = $1`, [id])), change).toBe(PERMISSION_DENIED)
    }
    expect(await sqlState(demo.query('update demo.orders set total = 0'))).toBe(PERMISSION_DENIED)
    expect(await sqlState(demo.query('update demo.order_lines set qty = 1'))).toBe(PERMISSION_DENIED)
    expect(await sqlState(demo.query(`update demo.subscribers set email = 'x@example.com'`))).toBe(PERMISSION_DENIED)

    // The seed deletes and inserts on every demo table.
    const { rows } = await db.owner.query<{ table: string; del: boolean; ins: boolean }>(
      `select t as table,
              has_table_privilege('umbrista_demo', 'demo.' || t, 'DELETE') as del,
              has_table_privilege('umbrista_demo', 'demo.' || t, 'INSERT') as ins
       from unnest($1::text[]) as t order by t`,
      [DEMO_TABLES],
    )
    expect(rows).toEqual(DEMO_TABLES.map((table) => ({ table, del: true, ins: true })))
    await db.owner.query('delete from demo.reservations')
  })

  it('let umbrista_app delete only what the nightly job deletes: never a sign-up, an order line or a staff account', async () => {
    const { rows } = await db.owner.query<{ table: string; del: boolean }>(
      `select t as table, has_table_privilege('umbrista_app', 'public.' || t, 'DELETE') as del
       from unnest($1::text[]) as t order by t`,
      [PUBLIC_TABLES],
    )
    expect(rows).toEqual(PUBLIC_TABLES.map((table) => ({ table, del: NIGHTLY_DELETES.includes(table) })))
  })

  it("still delete an order's lines with the order, though umbrista_app may not delete lines itself", async () => {
    const { rows } = await db.owner.query<{ id: string }>(
      `insert into public.orders (code, night, pickup_at, name, phone, total)
       values ('UMB-CASC22', '2026-10-01', '2026-10-01T22:00:00Z', 'Ines', '912345678', 340) returning id`,
    )
    const id = rows[0]?.id
    await db.owner.query(
      `insert into public.order_lines (order_id, line, item_id, name, qty, unit_price) values ($1, 1, 'fog-line', 'Fog Line', 1, 340)`,
      [id],
    )
    const app = await as('umbrista_app')
    expect(await sqlState(app.query('delete from public.order_lines where order_id = $1', [id]))).toBe(PERMISSION_DENIED)
    expect(await sqlState(app.query(`delete from public.subscribers where email = 'nobody@example.com'`))).toBe(PERMISSION_DENIED)
    await expect(app.query('delete from public.orders where id = $1', [id])).resolves.toMatchObject({ rowCount: 1 })
    const { rows: left } = await db.owner.query('select 1 from public.order_lines where order_id = $1', [id])
    expect(left).toEqual([])
  })

  it("leave the owner's later functions unexecutable until granted", async () => {
    await db.owner.query(`create function public.probe() returns int language sql as 'select 1'`)
    const { rows } = await db.owner.query<{ app: boolean; demo: boolean }>(
      `select has_function_privilege('umbrista_app', 'public.probe()', 'EXECUTE') as app,
              has_function_privilege('umbrista_demo', 'public.probe()', 'EXECUTE') as demo`,
    )
    expect(rows[0]).toEqual({ app: false, demo: false })
  })
})
