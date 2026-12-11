# Scroll-played product sequences — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or
> superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Replace the live 3D (hero cup, 3D menu, Brew's cup) with AI product videos played frame by frame by scroll
and drag, then remove three.js from the site.

**Architecture:** Accepted clips (masters in `media-src/sequences/`, git-ignored) are cut by a list-driven script into
numbered WebP frames plus a manifest under `public/sequences/`. One canvas component, `FrameSequence`, draws the frame
for a progress value (from the existing scroll stores, outside React) plus a drag/keyboard offset, loading frames
nearest-first after first paint and falling back to the nearest loaded frame. Each place swaps from 3D to its
sequence in its own task; three.js leaves last.

**Tech Stack:** React 19, TypeScript, Vite, Lenis + GSAP ScrollTrigger (existing), Canvas 2D, ffmpeg (system, for
`npm run frames`), Vitest, Playwright, Lighthouse CI.

**Spec:** `docs/specs/2026-12-01-scroll-video-products-design.md` (amends `docs/specs/2026-11-26-umbrista-design.md`).

**Where it fits:** after Task 14 (reserve, order, join) merges and before Task 15 (staff sign-in) in
`docs/plans/2026-11-26-umbrista.md`. Every sequence is already generated and accepted (2026-12-01/02); no generation
happens in this plan.

## Global Constraints

- No AI attribution anywhere: no `Co-Authored-By`, no "Generated with", no mention of AI tools in commits, PRs, code,
  comments or docs. Use the repository's configured git identity.
- Commits: conventional subject, blank line, short `- ` bullets; one concern per commit. One branch per task
  `task/s<n>-<slug>` from `develop`, one PR into `develop`, merge commit on green, then rename `merged/...`.
- No new runtime or dev dependencies (ffmpeg is a system tool, as for `npm run media`).
- CSP unchanged: nothing loaded from another origin; no inline `<script>`/`<style>`.
- Performance (mobile, throttled): LCP < 2.5 s, CLS < 0.05, Lighthouse performance ≥ 90 on `/`, `/menu`, `/visit`.
  Frames load only after first paint and on visitor intent (the existing `src/scene/gate.ts`).
- Budgets per sequence (committed frames): drink or cup turn ≤ 1.0 MB desktop tier / ≤ 0.4 MB phone tier; hero
  ≤ 4 MB desktop / ≤ 1.5 MB phone. Total committed frames ≤ 20 MB.
- Accessibility: WCAG 2.2 AA; every drag has buttons and arrow keys; names, prices, hours stay text; under reduced
  motion each sequence shows one still and never subscribes to scroll.
- No boxed or framed media: canvas edges fade into the page (soft radial mask) or sit on matching navy.
- **The owner's PC crashes under load:** implementers run no local build, e2e, Lighthouse, Docker or renders; only
  single-file `npx vitest run <file> --maxWorkers=1`, oxlint on touched files, `tsc -b` at most once per task.
  `npm run frames` runs one sequence at a time with `-threads 1` and a pause between sequences. CI verifies.

## Review Focus

1. **Fast flick:** scrolling faster than frames load must draw the nearest loaded frame, never a blank or black
   canvas, and catch up without a jump when frames arrive.
2. **Wrap at the seam:** dragging past frame N−1 goes to frame 0 (and backwards) with no repeated or skipped frame
   (clip first frame = last frame, so the last frame is dropped when cutting).
3. **Resize and device pixel ratio:** rotating a phone or zooming must redraw at the new size with no stretch or blur
   beyond DPR 2.
4. **Touch:** vertical scroll and pinch-zoom over a drink still work; horizontal drag starts only past a 6 px intent.
5. **Memory:** leaving the menu or a far drink releases its decoded frames; returning reloads without errors.

---

### Task S1: Frame pipeline and asset records

**Files:**
- Create: `scripts/frames.mjs`, `src/sequence/manifest.ts` (generated types + data), `src/sequence/plan.ts`
- Create (output, committed): `public/sequences/<id>/d/f###.webp`, `public/sequences/<id>/m/f###.webp`
- Modify: `package.json` (`"frames": "node scripts/frames.mjs"`), `docs/brand.md` (sequence assets),
  `.gitignore` (confirm `media-src/` ignored)
- Test: `src/sequence/plan.test.ts`

**Interfaces:**
- Produces: `SEQUENCES: Record<SequenceId, { frames: number; loop: boolean; aspect: [number, number];
  tiers: { d: number; m: number } /* widths */ }>`; `type SequenceId = 'hero' | 'cup-crema' | 'cup-bloom' |
  'cup-rosetta' | 'lantern' | 'fog-line' | 'sodium' | 'night-ferry' | 'low-tide' | 'umbra' | 'wet-cobble' |
  'three-oclock'`; `frameUrl(id: SequenceId, tier: 'd' | 'm', index: number): string` (0-based → `f001.webp`).
- `planFrames(sourceFrames: number, target: number, loop: boolean): number[]` — the source frame indices to keep.

- [ ] **Step 1: Failing tests** in `plan.test.ts`:
  - `planFrames(121, 60, true)` returns 60 evenly spaced indices from 0, never including 120 (the loop's last frame
    equals its first).
  - `planFrames(241, 120, false)` starts at 0 and ends at 240.
  - `frameUrl('lantern', 'd', 0)` is `'/sequences/lantern/d/f001.webp'`; index 59 → `f060.webp`.
  - every `SEQUENCES` entry has `frames ≥ 2` and both tier widths > 0.
- [ ] **Step 2:** Run `npx vitest run src/sequence/plan.test.ts --maxWorkers=1` → FAIL.
- [ ] **Step 3:** Implement `plan.ts`; `scripts/frames.mjs` reads a list (id, master file, loop, target frames,
  tier widths) — drinks and cups: 60 frames, `d` 720 px, `m` 360 px; hero: master is `hero-a.mp4` + `hero-b.mp4`
  joined (drop B's first frame), 120 frames, `d` 1280 px, `m` 640 px — and writes frames with ffmpeg
  (`-threads 1`, libwebp, quality tuned to meet the budgets) plus `src/sequence/manifest.ts`. `--only <id>` builds
  one sequence. The script fails if any sequence exceeds its budget.
- [ ] **Step 4:** Run the tests → PASS. Run `npm run frames -- --only <id>` for each sequence, one at a time, with a
  pause between. Record each sequence's sizes.
- [ ] **Step 5:** `docs/brand.md`: record every accepted clip and still with its job ID (hero A `afb3271b`, B
  `4adf6a29`, keyframes `d2d12c1c`, `5a89bed1`, `414261f9`, `c133e52e`; cup stills `8bb4ee69`, `8969e4fa`,
  `93fca3fd`; turns: lantern `472e606b`, fog-line `0b8a06e4`, sodium `5842427f`, night-ferry `8efa0866`, low-tide
  `9542937d`, umbra `7fd2c808`, wet-cobble `be0b5783`, three-oclock `7d89b431`, cup-crema `b4fe9bca`, cup-bloom
  `d798c14b`, cup-rosetta `ebd0334c`) and the rejected takes (`734b006d`, `0c5f979e`, `9c10da7e`, `5da3ec76`,
  `f6001e97`), model Kling 4.0 / Nano Banana 2, date.
- [ ] **Step 6:** Commit (script; frames; docs). PR; CI; merge; archive.

### Task S2: The FrameSequence player

**Files:**
- Create: `src/sequence/frameIndex.ts`, `src/sequence/frameLoader.ts`, `src/sequence/FrameSequence.tsx`,
  `src/sequence/FrameSequence.css`, `src/sequence/useTurn.ts`
- Test: `src/sequence/frameIndex.test.ts`, `src/sequence/frameLoader.test.ts`, `src/sequence/FrameSequence.test.tsx`

**Interfaces:**
- Consumes: `SEQUENCES`, `frameUrl` (S1); `useScenesMayStart` (`src/scene/gate.ts`); `usePrefersReducedMotion`.
- Produces:
  - `frameFor(progress: number, offset: number, count: number, loop: boolean): number` — clamped 0..count−1 when not
    looping; wrapped when looping; NaN progress → 0.
  - `loadOrder(current: number, count: number, loop: boolean): number[]` — every index once, nearest to `current`
    first (wrapping when looping).
  - `createFrameLoader(id, tier): { want(index): void; nearest(index): HTMLImageElement | null; release(): void }`.
  - `<FrameSequence id={SequenceId} progress={ReadonlyStore<number>} alt={string} turn?={TurnState}
    fit?={'cover' | 'contain'} />` — draws on a canvas; first paint is the frame-0 `<img>` (no canvas until intent);
    `data-live="ready"` after the first canvas draw, and `data-frame="<index>"` set to the frame last drawn (tests
    and e2e read it).
  - `useTurn({ count, loop }): TurnState & { bind: pointer handlers; left(): void; right(): void }` — 6 px intent
    threshold, pointer capture, arrow keys, buttons step `count / 24`.

- [ ] **Step 1: Failing tests:**
  - `frameFor(0.5, 0, 60, true) === 30`; `frameFor(1, 0, 60, false) === 59`; `frameFor(0, -1, 60, true) === 59`
    (wraps); `frameFor(0, -1, 60, false) === 0` (clamps); `frameFor(NaN, 0, 60, true) === 0`.
  - `loadOrder(10, 60, true)` starts `[10, 11, 9, 12, 8, …]`, has 60 unique entries; `loadOrder(0, 60, true)`
    includes 59 second-nearest.
  - loader: `nearest(i)` returns the closest *loaded* image (mock `Image` that loads on demand); `release()` drops
    references.
  - component: renders the frame-0 `<img>` with `alt` before intent and no canvas; after intent, draws frame for the
    store's progress (spy on `drawImage`); under reduced motion renders only the still and never subscribes to the
    store; arrow keys and the buttons move the frame; a horizontal drag under 6 px does nothing.
- [ ] **Step 2:** Run each test file → FAIL.
- [ ] **Step 3:** Implement. The draw loop runs on `requestAnimationFrame` only while the store changes or a drag
  is active (no idle loop); draws at `min(devicePixelRatio, 2)`; `cover` crops, `contain` letterboxes on the page
  navy; releases the loader when the element is far off screen (`IntersectionObserver`, `rootMargin: '150%'`).
- [ ] **Step 4:** Run the tests → PASS. Commit; PR; CI; merge; archive.

### Task S3: Landing — the hero sequence replaces the live cup

**Files:**
- Modify: `src/pages/Landing.tsx`, `src/pages/Landing.css`, `src/pages/landing/CupStage.tsx` (→ renders
  `FrameSequence id="hero"`), `src/pages/landing/journeyScroll.ts` (progress mapping)
- Remove from the landing: `Journey` / `LivingBackground` usage, `HeroCup`, `CupControls`, `cupInput` wiring
- Test: `src/pages/Landing.test.tsx`, `e2e/landing-media.spec.ts`, `e2e/landing-chapter.spec.ts`

**Interfaces:**
- Consumes: `FrameSequence`, `journeyProgress` (`src/scene/journey/progress.ts`), `CHAPTERS`.
- Produces: chapters 2–5 map linearly onto the hero sequence (chapter 2 start → frame 0, chapter 5 end → last frame),
  pinned; chapter 1 (the craft film) and everything above it unchanged.

**Plan decision (record in PROJECT-STATE; owner may override):** the street-at-dusk living background and the window
photo leave the landing — the hero sequence on its navy stage is the whole of chapters 2–5, with the chapter
headlines over a left scrim. The street and window photos stay on Visit and Story.

- [ ] **Step 1: Failing tests:** chapter headlines still render as text in order; under reduced motion each chapter
  shows the hero still for its midpoint (frame indices 15, 45, 75, 105 of 120) and nothing scrubs; before intent no
  hero frames beyond frame 0 are requested; e2e: scrolling from chapter 2 to 5 changes the drawn frame index
  (`data-frame` attribute) monotonically, and CLS stays 0 while frames load.
- [ ] **Step 2:** Run → FAIL. **Step 3:** Implement; portrait screens use `fit="contain"` on the navy.
- [ ] **Step 4:** Run the touched unit tests → PASS; push; CI (e2e + Lighthouse on `/`) green. Commit; PR; merge;
  archive.

### Task S4: Menu — drink turns replace the 3D bar and counter

**Files:**
- Modify: `src/menu/DrinkStage.tsx`, `src/menu/DrinkStage.css`, `src/menu/MenuCounter.tsx`, `src/menu/stills.ts`,
  `src/pages/Menu.tsx`, `shared/menu.ts` (`sequence?: SequenceId` per drink; Last Tram → `cup-crema`)
- Remove: `src/menu/BarScene.tsx`, `src/menu/CounterScene.tsx`, `src/menu/useDrinkModel.ts`, `src/menu/sceneParts.tsx`,
  their tests; `barProgress` keeps only what the sequences need
- Test: `src/menu/DrinkStage.test.tsx`, `src/menu/MenuCounter.test.tsx`, `src/pages/Menu.test.tsx`, `e2e/menu.spec.ts`

**Interfaces:**
- Consumes: `FrameSequence`, `useTurn`, the menu's scroll progress per section.
- Produces: each drink section's turn follows its own scroll progress (one full turn across the section) plus drag;
  the counter shows each drink's frame 0 as a still (no canvases); only the drink on screen and its neighbours load
  frames (as before for models).

- [ ] **Step 1: Failing tests:** every drink renders name, notes, price and "Add to order" as text; each drink
  section has Turn left/right buttons that change `data-frame`; a drink's turn wraps past the last frame; only on-screen
  and neighbour sequences request frames (spy on the loader); the counter remains a keyboard listbox with stills;
  reduced motion shows stills only.
- [ ] **Step 2:** Run → FAIL. **Step 3:** Implement. **Step 4:** Run → PASS; CI green (Lighthouse on `/menu`).
  Commit; PR; merge; archive.

### Task S5: Brew — the cup for the chosen milk

**Files:**
- Modify: `src/pages/Brew.tsx`, `src/pages/Brew.css`, `src/scene/cup/brewSurface.ts` (→ `sequenceForMilk`)
- Remove: `src/scene/cup/BrewCup.tsx` and its test
- Test: `src/pages/Brew.test.tsx`, `src/scene/cup/brewSurface.test.ts`

**Interfaces:**
- Produces: `sequenceForMilk(milk: string): 'cup-crema' | 'cup-bloom' | 'cup-rosetta'` (none → crema, a spot of
  foam → bloom, whole/oat → rosetta); Brew shows `FrameSequence` for it with drag and Turn buttons, crossfading
  (~0.4 s, instant under reduced motion) when the milk changes and keeping the turn angle.

- [ ] **Step 1: Failing tests:** each milk choice maps as above; changing the milk swaps the sequence and keeps the
  current frame index; the live description and price are unchanged; reduced motion shows the still for the milk.
- [ ] **Step 2:** Run → FAIL. **Step 3:** Implement. **Step 4:** Run → PASS; CI green. Commit; PR; merge; archive.

### Task S6: Remove the 3D

**Files:**
- Remove: `src/scene/cup/*` (except `brewSurface.ts` if still used), `src/scene/background/*`, `src/scene/journey/Journey.tsx`,
  `src/scene/SceneCanvas.tsx`, `SceneBoundary.tsx`, `nightRoom.ts`, `scene-quality.ts`, `quality.ts`, `scene-ready.ts`,
  `visibility.ts` (whatever no longer has an importer), `public/models/`, `scripts/models.mjs`, `scripts/cup-still/`,
  the `models` npm script, `@gltf-transform/cli`
- Modify: `package.json` / lockfile (remove `three`, `@react-three/fiber`, `@react-three/drei`, `@types/three`),
  `vite.config.ts` (drop meshopt/three chunking), `docs/brand.md` (3D models: retired, masters kept), `README.md`,
  `CHANGELOG.md`, `docs/PROJECT-STATE.md`, `docs/learning-log.md`
- Keep: `src/scene/gate.ts` (intent gate) — move to `src/sequence/gate.ts` if `src/scene/` empties
- Test: existing suites; `src/app/routes.test.tsx`

- [ ] **Step 1:** `git grep -n "three\|@react-three\|meshopt\|\.glb"` lists every remaining use; remove them.
- [ ] **Step 2:** Run touched test files → PASS; push; CI green including Lighthouse on `/`, `/menu`, `/visit` (expect
  a smaller JavaScript bundle; record before/after in the PR).
- [ ] **Step 3:** Commit (code; dependencies; docs). PR; merge; archive.
