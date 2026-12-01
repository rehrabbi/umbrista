// Cuts the accepted product videos (local masters in media-src/sequences/) into the numbered WebP
// frames the page draws by scroll and drag, in public/sequences/<id>/<tier>/f001.webp ..., and
// writes src/sequence/manifest.ts. Masters are never committed; the frames and the manifest are.
//
//   npm run frames                  cut every sequence
//   npm run frames -- --only <id>   cut one sequence (the way to run it: one at a time)
//
// Needs the system `ffmpeg` and `ffprobe` (with libwebp) and nothing else: no npm dependency, and
// Node 24's own TypeScript support to share src/sequence/plan.ts with the page. Every encode runs
// on one thread and strips metadata, so a re-cut gives the same bytes and `git status` stays clean.
//
// Each tier is encoded at the highest WebP quality, from QUALITY_START down in steps of
// QUALITY_STEP, that keeps the tier within its budget. Below QUALITY_FLOOR the frames look poor,
// so the script fails instead of going lower, and a re-cut never replaces frames that are on disk
// until the new ones are within budget.

import { spawnSync } from 'node:child_process'
import { existsSync, mkdirSync, readdirSync, renameSync, rmSync, statSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { planFrames } from '../src/sequence/plan.ts'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const SRC = join(root, 'media-src', 'sequences')
const OUT = join(root, 'public', 'sequences')
const MANIFEST = join(root, 'src', 'sequence', 'manifest.ts')

const MB = 1_000_000
const QUALITY_START = 85
const QUALITY_STEP = 5
const QUALITY_FLOOR = 55
// All committed frames together, every sequence and tier.
const TOTAL_BUDGET = 20 * MB

// A drink's or a cup's turn: one full turn, its last frame equal to its first (so it loops).
const TURN = {
  loop: true,
  aspect: [1, 1],
  frames: 60,
  tiers: { d: { width: 720, budget: 1.0 * MB }, m: { width: 360, budget: 0.4 * MB } },
}

// The sequences, in the order the manifest lists them. `masters` are joined in order, each one after
// the first dropping its own first frame (it equals the frame the one before ends on). Rejected
// takes (`*-rejected-*.mp4`) are never listed.
const SEQUENCES = [
  {
    id: 'hero',
    masters: ['hero-a.mp4', 'hero-b.mp4'],
    loop: false,
    aspect: [16, 9],
    frames: 120,
    tiers: { d: { width: 1280, budget: 4 * MB }, m: { width: 640, budget: 1.5 * MB } },
  },
  ...['cup-crema', 'cup-bloom', 'cup-rosetta', 'lantern', 'fog-line', 'sodium', 'night-ferry', 'low-tide', 'umbra',
    'wet-cobble', 'three-oclock'].map((id) => ({ id, masters: [`${id}.mp4`], ...TURN })),
]

const BITEXACT = ['-map_metadata', '-1', '-fflags', '+bitexact', '-flags:v', '+bitexact']
const ONE_THREAD = ['-threads', '1', '-filter_threads', '1', '-filter_complex_threads', '1']

// The temporary `.<tier>-cut` folders on disk right now, so a failure anywhere removes them all.
const tempDirs = new Set()

function fail(message) {
  for (const dir of tempDirs) rmSync(dir, { recursive: true, force: true })
  console.error(`frames: ${message}`)
  process.exit(1)
}

function run(cmd, args) {
  const result = spawnSync(cmd, args, { encoding: 'utf8', maxBuffer: 16 * MB })
  if (result.error || result.status !== 0) {
    fail(`${cmd} failed: ${result.error?.message ?? result.stderr.trim().split('\n').slice(-3).join(' | ')}`)
  }
  return result.stdout
}

function requireTool(tool) {
  const check = spawnSync(tool, ['-version'], { encoding: 'utf8' })
  if (check.error || check.status !== 0) {
    fail(`${tool} was not found on PATH. Install ffmpeg (https://ffmpeg.org/download.html) and try again.`)
  }
}

function requireMaster(file) {
  if (file.includes('-rejected-')) fail(`${file} is a rejected take and is never cut`)
  const path = join(SRC, file)
  if (!existsSync(path)) {
    fail(`missing master media-src/sequences/${file}. The masters are not committed; copy them in first.`)
  }
  return path
}

/** Width, height and frame count (counted from the packets, without decoding). */
function probe(path) {
  const out = run('ffprobe', ['-v', 'error', '-select_streams', 'v:0', '-count_packets',
    '-show_entries', 'stream=width,height,nb_read_packets', '-of', 'csv=p=0', path])
  const [width, height, frames] = out.trim().split(',').map(Number)
  if (!width || !height || !frames) fail(`could not read ${path}`)
  return { width, height, frames }
}

const even = (n) => 2 * Math.floor(n / 2)

/** The largest centred crop of the source with the sequence's aspect, in even pixels, or none. */
function cropFor({ width, height }, [aw, ah]) {
  if (width * ah === height * aw) return null
  if (width * ah > height * aw) return { width: even(Math.round((height * aw) / ah)), height }
  return { width, height: even(Math.round((width * ah) / aw)) }
}

function sizeOf(dir) {
  if (!existsSync(dir)) return 0
  return readdirSync(dir).reduce((sum, file) => sum + statSync(join(dir, file)).size, 0)
}

function webpsIn(dir) {
  return existsSync(dir) ? readdirSync(dir).filter((file) => file.endsWith('.webp')) : []
}

function mb(bytes) {
  return `${(bytes / MB).toFixed(2)} MB`
}

/** Cuts one sequence's tiers into temporary folders; nothing on disk changes until all are in budget. */
function cut(sequence) {
  const inputs = sequence.masters.map(requireMaster)
  const probes = inputs.map(probe)
  const [first] = probes
  if (probes.some((p) => p.width !== first.width || p.height !== first.height)) {
    fail(`${sequence.id}: its masters differ in size`)
  }
  // Each master after the first drops its first frame, the one the master before it ends on.
  const sourceFrames = probes.reduce((sum, p, i) => sum + p.frames - (i === 0 ? 0 : 1), 0)
  const kept = planFrames(sourceFrames, sequence.frames, sequence.loop)
  const crop = cropFor(first, sequence.aspect)
  console.log(`${sequence.id}  ${sequence.masters.join(' + ')}  ${first.width}x${first.height}, ` +
    `${sourceFrames} frames -> ${kept.length}${crop ? `, cropped to ${crop.width}x${crop.height}` : ''}`)

  const joinStep = sequence.masters.length > 1
    ? `${inputs.slice(1).map((_, i) => `[${i + 1}:v]trim=start_frame=1,setpts=PTS-STARTPTS[j${i + 1}];`).join('')}` +
      `[0:v]${inputs.slice(1).map((_, i) => `[j${i + 1}]`).join('')}concat=n=${inputs.length}:v=1:a=0,`
    : '[0:v]'
  // ffmpeg's expression parser refuses one long chain of 120 terms, so they go in groups of 20.
  const terms = kept.map((n) => `eq(n,${n})`)
  const groups = Array.from({ length: Math.ceil(terms.length / 20) }, (_, g) => `(${terms.slice(g * 20, g * 20 + 20).join('+')})`)
  const select = `select='${groups.join('+')}'`

  const tiers = {}
  for (const [tier, { width, budget }] of Object.entries(sequence.tiers)) {
    const height = 2 * Math.round((width * sequence.aspect[1]) / sequence.aspect[0] / 2)
    const graph = `${joinStep}${crop ? `crop=${crop.width}:${crop.height},` : ''}${select},` +
      `scale=${width}:${height}:flags=lanczos[v]`
    const tmp = join(OUT, sequence.id, `.${tier}-cut`)
    tempDirs.add(tmp)
    let quality = QUALITY_START
    for (;;) {
      rmSync(tmp, { recursive: true, force: true })
      mkdirSync(tmp, { recursive: true })
      run('ffmpeg', ['-v', 'error', '-y', ...ONE_THREAD, ...inputs.flatMap((i) => ['-i', i]),
        '-filter_complex', graph, '-map', '[v]', '-fps_mode', 'passthrough', ...BITEXACT,
        '-c:v', 'libwebp', '-quality', String(quality), '-compression_level', '6', '-threads', '1',
        '-f', 'image2', '-start_number', '1', join(tmp, 'f%03d.webp')])
      const files = webpsIn(tmp)
      if (files.length !== kept.length) fail(`${sequence.id}/${tier}: wrote ${files.length} frames, expected ${kept.length}`)
      const bytes = sizeOf(tmp)
      const largest = Math.max(...files.map((file) => statSync(join(tmp, file)).size))
      const within = bytes <= budget
      console.log(`  ${tier}  ${width}x${height}  q${quality}  ${files.length} frames  ${mb(bytes)}` +
        `  (largest ${(largest / 1024).toFixed(0)} KB)${within ? '' : `  over ${mb(budget)}`}`)
      if (within) {
        tiers[tier] = { tmp, bytes, quality }
        break
      }
      if (quality - QUALITY_STEP < QUALITY_FLOOR) {
        fail(`${sequence.id}/${tier} is ${mb(bytes)} at quality ${quality}, over its ${mb(budget)} budget, and ` +
          `quality will not go below ${QUALITY_FLOOR}. Shorten the sequence or narrow the tier instead.`)
      }
      quality -= QUALITY_STEP
    }
  }
  return tiers
}

/** Every committed frame byte outside the given sequence. */
function totalExcept(id) {
  if (!existsSync(OUT)) return 0
  return readdirSync(OUT)
    .filter((dir) => dir !== id)
    .reduce((sum, dir) => sum + ['d', 'm'].reduce((s, tier) => s + sizeOf(join(OUT, dir, tier)), 0), 0)
}

function writeManifest() {
  const body = SEQUENCES.map((s) => {
    const key = /^[a-z]+$/.test(s.id) ? s.id : `'${s.id}'`
    return `  ${key}: { frames: ${s.frames}, loop: ${s.loop}, aspect: [${s.aspect.join(', ')}], ` +
      `tiers: { d: ${s.tiers.d.width}, m: ${s.tiers.m.width} } },`
  }).join('\n')
  writeFileSync(MANIFEST, `// Generated by \`npm run frames\` (scripts/frames.mjs). Do not edit by hand.
// Every sequence is public/sequences/<id>/<tier>/f001.webp to f<frames>.webp (see frameUrl in
// ./plan): tier d for desktops, m for phones, \`tiers\` holding each tier's frame width in px.
// \`aspect\` is width : height. A loop's last frame steps on to its first.

export interface SequenceEntry {
  readonly frames: number
  readonly loop: boolean
  readonly aspect: readonly [number, number]
  readonly tiers: { readonly d: number; readonly m: number }
}

export const SEQUENCES = {
${body}
} as const satisfies Record<string, SequenceEntry>

export type SequenceId = keyof typeof SEQUENCES
export type SequenceTier = keyof SequenceEntry['tiers']
`)
  console.log('wrote src/sequence/manifest.ts')
}

const onlyAt = process.argv.indexOf('--only')
const only = onlyAt === -1 ? null : process.argv[onlyAt + 1]
// Without a value, --only must not fall through to cutting every sequence: that is the heavy run.
if (onlyAt !== -1 && (!only || only.startsWith('-'))) fail('--only needs a sequence id')
const chosen = only ? SEQUENCES.filter((s) => s.id === only) : SEQUENCES
if (chosen.length === 0) fail(`--only needs one of: ${SEQUENCES.map((s) => s.id).join(', ')}`)

requireTool('ffmpeg')
requireTool('ffprobe')
mkdirSync(dirname(MANIFEST), { recursive: true })

for (const sequence of chosen) {
  const tiers = cut(sequence)
  const bytes = Object.values(tiers).reduce((sum, t) => sum + t.bytes, 0)
  const total = totalExcept(sequence.id) + bytes
  if (total > TOTAL_BUDGET) {
    fail(`all committed frames would be ${mb(total)}, over the ${mb(TOTAL_BUDGET)} budget`)
  }
  // A re-cut replaces the sequence's frames rather than adding to them.
  for (const [tier, t] of Object.entries(tiers)) {
    const dir = join(OUT, sequence.id, tier)
    rmSync(dir, { recursive: true, force: true })
    renameSync(t.tmp, dir)
    tempDirs.delete(t.tmp)
  }
  console.log(`  ${sequence.id}: ${mb(bytes)}; all committed frames ${mb(total)}`)
}

writeManifest()
