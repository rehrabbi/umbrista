import { z } from 'zod'

/*
 * zod, set up once for the browser and the functions alike. `jitless` keeps zod from compiling its
 * object parsers with `new Function`, and from first trying whether it may: the site's Content
 * Security Policy allows no eval (`script-src 'self'`), and the browser reports even that caught
 * try as a violation. The setting must be in place before the first schema is built, so every
 * module here that builds one imports `z` from this file, never from 'zod' itself.
 */
z.config({ jitless: true })

export { z }
