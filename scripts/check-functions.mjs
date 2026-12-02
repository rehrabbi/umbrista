/*
 * Proves the serverless functions load as Vercel's Node runtime loads them: as native ES modules.
 *
 *   npm run check:functions
 *
 * The npm script first compiles tsconfig.functions.json (api/, server/, shared/) to JavaScript in
 * node_modules/.tmp/functions; this script then imports every function from that output with
 * Node's own loader. Node resolves a relative import only by its exact file name, so an import
 * written without its .js extension fails here with ERR_MODULE_NOT_FOUND, as it would on Vercel.
 * Importing a function connects to nothing: its database pool is made on its first request.
 *
 * The functions are every .ts file under api/ except tests, as Vercel finds them (.vercelignore
 * leaves the tests out). Each must export a request handler as its default export.
 */

import { existsSync } from 'node:fs'
import { readdir, writeFile } from 'node:fs/promises'
import { join, resolve } from 'node:path'
import { pathToFileURL } from 'node:url'

const ROOT = resolve(import.meta.dirname, '..')
const OUT = resolve(ROOT, process.argv[2] ?? 'node_modules/.tmp/functions')

if (!existsSync(join(OUT, 'api'))) {
  console.error(`No compiled functions in ${OUT}. Run npm run check:functions, which compiles them first.`)
  process.exit(1)
}

// The output sits under node_modules/, where Node does not look past for the package's own
// package.json; say what the package says, so the files load as ES modules exactly as on Vercel.
await writeFile(join(OUT, 'package.json'), '{ "type": "module" }\n')

const functions = (await readdir(join(ROOT, 'api'), { recursive: true }))
  .map((file) => file.split('\\').join('/'))
  .filter((file) => file.endsWith('.ts') && !file.endsWith('.test.ts'))
  .toSorted()

let failed = 0
for (const file of functions) {
  const compiled = join(OUT, 'api', file.replace(/\.ts$/, '.js'))
  try {
    const loaded = await import(pathToFileURL(compiled).href)
    if (typeof loaded.default !== 'function') throw new Error('its default export is not a request handler')
    console.log(`ok    api/${file}`)
  } catch (error) {
    failed += 1
    const code = error && typeof error === 'object' && 'code' in error ? `${error.code}: ` : ''
    console.error(`FAIL  api/${file}: ${code}${error instanceof Error ? error.message : String(error)}`)
  }
}

if (functions.length === 0) {
  console.error('No functions found in api/.')
  process.exit(1)
}
console.log(`${functions.length - failed} of ${functions.length} functions load as ES modules.`)
if (failed > 0) process.exit(1)
