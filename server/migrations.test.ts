import pg from 'pg'
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest'
import { migrate } from '../scripts/migrate'
import { SKIP_MESSAGE, createTestDatabase, sqlState, suiteName, testDatabaseUrl, type TestDatabase, type TestRole } from './test-db'

const PERMISSION_DENIED = '42501'
const MIGRATIONS = ['0001_init.sql', '0002_demo.sql', '0003_harden.sql', '0004_idempotency_request.sql']
const PUBLIC_TABLES = ['idempotency_keys', 'order_lines', 'orders', 'rate_limits', 'reservations', 'sessions', 'staff', 'subscribers']
const DEMO_TABLES = ['order_lines', 'orders', 'reservations', 'subscribers']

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

  it('let umbrista_demo look up only a live demo session, through demo_session', async () => {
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
    const live = async (token: string) =>
      (await demo.query<{ live: boolean }>('select public.demo_session($1) as live', [token])).rows[0]?.live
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

  it("leave the owner's later functions unexecutable until granted", async () => {
    await db.owner.query(`create function public.probe() returns int language sql as 'select 1'`)
    const { rows } = await db.owner.query<{ app: boolean; demo: boolean }>(
      `select has_function_privilege('umbrista_app', 'public.probe()', 'EXECUTE') as app,
              has_function_privilege('umbrista_demo', 'public.probe()', 'EXECUTE') as demo`,
    )
    expect(rows[0]).toEqual({ app: false, demo: false })
  })
})
