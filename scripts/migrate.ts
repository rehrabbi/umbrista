import { readFile, readdir } from 'node:fs/promises'
import { join } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import pg from 'pg'

/*
 * Applies the migrations in db/migrations, in name order, each once.
 *
 *   npm run migrate
 *
 * Connects with MIGRATE_DATABASE_URL, the owner role (it creates tables, schemas and roles); never
 * with the app's or the demo's connection string. Reads .env if there is one.
 *
 * Each file runs in its own transaction and is recorded in public.schema_migrations in the same
 * transaction, so a file either applies whole and is recorded, or not at all. An advisory lock
 * keeps two runs from applying the same file at once. Applied files are never edited: a change is a
 * new file.
 */

export const MIGRATIONS_DIR = fileURLToPath(new URL('../db/migrations/', import.meta.url))

const FILE = /^\d{4}_[a-z0-9_]+\.sql$/

/** Any fixed number: the advisory lock's key for "a migration run is in progress". */
const LOCK = 1_312_001

/** The part of a pg client the runner uses: one connection, so the lock and transactions hold. */
type Connection = Pick<pg.Client, 'query'>

/** Applies every migration not yet recorded, in order. Returns the names it applied. */
export async function migrate(client: Connection, dir: string = MIGRATIONS_DIR): Promise<string[]> {
  await client.query('select pg_advisory_lock($1)', [LOCK])
  try {
    await client.query(
      `create table if not exists public.schema_migrations (
         name text primary key,
         applied_at timestamptz not null default now()
       )`,
    )
    const { rows } = await client.query<{ name: string }>('select name from public.schema_migrations')
    const done = new Set(rows.map((row) => row.name))
    const files = (await readdir(dir)).filter((file) => FILE.test(file)).toSorted()
    const applied: string[] = []
    for (const file of files) {
      if (done.has(file)) continue
      const sql = await readFile(join(dir, file), 'utf8')
      await client.query('begin')
      try {
        await client.query(sql)
        await client.query('insert into public.schema_migrations (name) values ($1)', [file])
        await client.query('commit')
      } catch (error) {
        await client.query('rollback')
        throw new Error(`Migration ${file} failed: ${(error as Error).message}`, { cause: error })
      }
      applied.push(file)
    }
    return applied
  } finally {
    await client.query('select pg_advisory_unlock($1)', [LOCK])
  }
}

async function main(): Promise<void> {
  try {
    process.loadEnvFile('.env')
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code !== 'ENOENT') throw error
  }
  const connectionString = process.env.MIGRATE_DATABASE_URL
  if (!connectionString) {
    console.error('MIGRATE_DATABASE_URL is not set: the owner role\'s connection string (see .env.example).')
    process.exitCode = 1
    return
  }
  const client = new pg.Client({ connectionString })
  await client.connect()
  try {
    const applied = await migrate(client)
    console.log(applied.length ? `Applied ${applied.join(', ')}.` : 'Nothing to apply: the database is up to date.')
  } finally {
    await client.end()
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  main().catch((error: unknown) => {
    console.error((error as Error).message)
    process.exitCode = 1
  })
}
