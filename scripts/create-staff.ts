import { stdin, stdout } from 'node:process'
import { createInterface } from 'node:readline/promises'
import { Writable } from 'node:stream'
import { pathToFileURL } from 'node:url'
import { parseArgs } from 'node:util'
import pg from 'pg'
import { z } from 'zod'
import { hashPassword, passwordProblem } from '../server/password'
import { insertStaff } from '../server/repo/staff'

/*
 * Adds a staff account. There is no sign-up page: staff accounts are made only here, by the owner.
 *
 *   npm run create-staff -- --email mara@example.com --name "Mara Quint"
 *
 * Asks for the password twice without showing it (at least 12 characters), hashes it with bcrypt
 * at cost 12, and stores the hash. The password and the hash are never printed.
 *
 * Connects with MIGRATE_DATABASE_URL, the owner role, as scripts/migrate.ts does: the app's role
 * can read staff accounts but never add one. Reads .env if there is one.
 */

const Staff = z.strictObject({
  email: z.string().trim().max(254).pipe(z.email()),
  name: z
    .string()
    .trim()
    .min(1)
    .max(80)
    .regex(/^[^\p{Cc}\p{Cf}]*$/u),
})

/** Asks questions on the terminal; `hidden` ones are typed without being shown. */
function terminal() {
  let muted = false
  // Everything readline writes (the typed characters among it) goes through here, and is dropped
  // while a hidden answer is being typed.
  const output = new Writable({
    write(chunk: Buffer | string, encoding: BufferEncoding, callback: () => void) {
      if (!muted) stdout.write(chunk, encoding)
      callback()
    },
  })
  // No history: readline would otherwise keep each line typed, the password among them, in memory.
  const lines = createInterface({ input: stdin, output, terminal: true, historySize: 0 })
  return {
    async hidden(question: string): Promise<string> {
      stdout.write(question)
      muted = true
      try {
        return await lines.question('')
      } finally {
        muted = false
        stdout.write('\n')
      }
    },
    close: () => lines.close(),
  }
}

async function main(): Promise<void> {
  const { values } = parseArgs({ options: { email: { type: 'string' }, name: { type: 'string' } } })
  const staff = Staff.safeParse(values)
  if (!staff.success) {
    console.error('Usage: npm run create-staff -- --email <address> --name "<name>" (a real email address, a name of 1 to 80 characters).')
    process.exitCode = 1
    return
  }
  if (!stdin.isTTY) {
    console.error('Run this in a terminal: it asks for the password, and never takes one from a pipe or an argument.')
    process.exitCode = 1
    return
  }

  try {
    process.loadEnvFile('.env')
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code !== 'ENOENT') throw error
  }
  const connectionString = process.env.MIGRATE_DATABASE_URL
  if (!connectionString) {
    console.error("MIGRATE_DATABASE_URL is not set: the owner role's connection string (see .env.example).")
    process.exitCode = 1
    return
  }

  const ask = terminal()
  let passwordHash: string
  try {
    const password = await ask.hidden('Password: ')
    const again = await ask.hidden('The same password again: ')
    const problem = passwordProblem(password, again)
    if (problem) {
      console.error(problem)
      process.exitCode = 1
      return
    }
    passwordHash = await hashPassword(password)
  } finally {
    ask.close()
  }

  const client = new pg.Client({ connectionString })
  await client.connect()
  try {
    await insertStaff(client, { ...staff.data, passwordHash })
    console.log(`Added ${staff.data.name} (${staff.data.email}) as staff.`)
  } catch (error) {
    if ((error as { code?: string }).code === '23505') {
      console.error('A staff member with that email address already exists.')
      process.exitCode = 1
      return
    }
    throw error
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
