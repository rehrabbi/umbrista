/// <reference types="vitest/config" />
import { writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import react from '@vitejs/plugin-react'
import { defineConfig, type Plugin } from 'vite'
import { MEDIA } from './src/media/manifest'
import { srcSet } from './src/media/srcset'

/**
 * Preloads the fonts every page's first screen sets (the display face for headings, and the text
 * face's regular and bold), so they arrive with the script instead of after the first layout. A
 * font that swaps in after the page has drawn reflows its text, and the landing's large title moved
 * by enough to count as a layout shift. Build only: the file names carry content hashes.
 */
function preloadFirstScreenFonts(): Plugin {
  const FIRST_SCREEN = [
    /big-shoulders-display-latin-800-normal-[\w-]+\.woff2$/,
    /atkinson-hyperlegible-next-latin-400-normal-[\w-]+\.woff2$/,
    /atkinson-hyperlegible-next-latin-700-normal-[\w-]+\.woff2$/,
  ]
  return {
    name: 'umbrista:preload-first-screen-fonts',
    apply: 'build',
    transformIndexHtml: {
      order: 'post',
      handler(_html, context) {
        const files = Object.keys(context.bundle ?? {}).filter((file) => FIRST_SCREEN.some((font) => font.test(file)))
        return files.map((file) => ({
          tag: 'link',
          attrs: { rel: 'preload', href: `/${file}`, as: 'font', type: 'font/woff2', crossorigin: '' },
          injectTo: 'head' as const,
        }))
      },
    },
  }
}

/** The landing hero's poster: the page's largest image, and the one it is judged by. */
const HERO_POSTER = 'steam-loop-poster'

/** The page every route but `/` is served: index.html without the landing's preload (vercel.json). */
const SPA_PAGE = 'spa.html'

/** A value made safe inside a double-quoted HTML attribute. */
const quote = (value: string) => value.replaceAll('&', '&amp;').replaceAll('"', '&quot;')

/**
 * Preloads the landing hero's poster from the HTML, so the browser starts on it at once instead of
 * after the app's script has run and rendered the `<picture>`. Only on `/`, and with no script (the
 * Content Security Policy allows none inline): the build writes the page twice. index.html, which
 * serves `/`, carries the preload as a plain `<link>`; spa.html, the same page without it, serves
 * every other route through vercel.json's rewrite, so no other page fetches the landing's image.
 * The preload's srcset and sizes are the picture's own AVIF source, so the same file is used, not a
 * second one. Build only.
 */
function preloadHeroPoster(): Plugin {
  const attributes = {
    rel: 'preload',
    as: 'image',
    type: 'image/avif',
    imagesrcset: srcSet(HERO_POSTER, MEDIA[HERO_POSTER].widths, 'avif'),
    imagesizes: '100vw',
    fetchpriority: 'high',
  }
  const link = `<link ${Object.entries(attributes)
    .map(([key, value]) => `${key}="${quote(value)}"`)
    .join(' ')}>`
  const CHARSET = /<meta charset="[^"]*"\s*\/?>/i

  return {
    name: 'umbrista:preload-hero-poster',
    apply: 'build',
    // After every file is written, so the page here is the final one, whatever order the hooks run in.
    async writeBundle(options, bundle) {
      const page = bundle['index.html']
      if (!options.dir || page?.type !== 'asset' || typeof page.source !== 'string') {
        return this.error('preload-hero-poster: the build wrote no index.html to copy')
      }
      const html = page.source
      if (!CHARSET.test(html)) return this.error('preload-hero-poster: index.html has no <meta charset> to put the preload after')
      await writeFile(join(options.dir, SPA_PAGE), html)
      await writeFile(join(options.dir, 'index.html'), html.replace(CHARSET, (charset) => `${charset}\n    ${link}`))
    },
  }
}

export default defineConfig({
  plugins: [react(), preloadFirstScreenFonts(), preloadHeroPoster()],
  test: {
    exclude: ['e2e/**', 'node_modules/**', 'dist/**'],
    // Two projects: the page code under jsdom with its browser stubs, and the server code under
    // plain Node, where the jsdom setup (window, canvas) has nothing to stub.
    projects: [
      {
        extends: true,
        test: {
          name: 'web',
          environment: 'jsdom',
          setupFiles: ['./src/test/setup.ts'],
          include: ['src/**/*.test.{ts,tsx}', 'shared/**/*.test.ts'],
        },
      },
      {
        extends: true,
        test: {
          name: 'server',
          environment: 'node',
          include: ['server/**/*.test.ts', 'api/**/*.test.ts', 'scripts/**/*.test.ts'],
        },
      },
    ],
  },
})
