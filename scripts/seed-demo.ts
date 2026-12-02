import { pathToFileURL } from 'node:url'
import pg from 'pg'
import { seedDemo } from '../server/demo'

/*
 * Resets the staff demo to its seed: invented records for the café night current now.
 *
 *   npm run seed-demo
 *
 * Connects with DEMO_DATABASE_URL, the demo's own role, which may change only the tables in the
 * `demo` schema and cannot read or change a real record. The nightly job does the same after each
 * closing (api/cron/nightly.ts); this is for a new database, or to reset the demo by hand. Reads
 * .env if there is one. Prints only how many records it wrote.
 */

async function main(): Promise<void> {
  try {
    process.loadEnvFile('.env')
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code !== 'ENOENT') throw error
  }
  const connectionString = process.env.DEMO_DATABASE_URL
  if (!connectionString) {
    console.error('DEMO_DATABASE_URL is not set: the demo role\'s connection string (see .env.example).')
    process.exitCode = 1
    return
  }
  const client = new pg.Client({ connectionString })
  await client.connect()
  try {
    const counts = await seedDemo(client)
    console.log(`The demo is reset: ${counts.reservations} reservations, ${counts.orders} orders and ${counts.subscribers} sign-ups.`)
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
