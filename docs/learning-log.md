# Umbrista learning log

A running record of decisions, why they were made, and what was learned. Newest entries at the
bottom. Each entry: what was decided, why, and what to remember.

---

## 2026-11-26: Choosing the concept

**Decided.** An invented night coffee bar that opens at dusk, named Umbrista (*umbra*, shadow, plus
*barista*), with a full café website as a portfolio piece.

**Why.** The owner wanted a site that proves three things at once: craft (cinematic, interactive,
real-time 3D at the level of two reference reels studied that day), engineering (fast, accessible,
secure, with a real backend and tests, run like SentinelOps), and originality (nothing that looks
generated or like every other coffee site). A café is a familiar business, so the work can go into
the experience rather than explaining the product. Setting it at night gives a distinctive mood and
a palette that avoids coffee-brown clichés: deep blues and inks, one warm lamp colour, crema used
sparingly.

**Choices made along the way.**

- The brand is invented from scratch, in a fictional city, so no real business or trademark is
  involved. The name was checked for existing cafés and trademarks on 2026-11-26.
- All four 3D moments were chosen: a living background, a scroll journey, a hero cup to play with,
  and a brew-your-own configurator.
- The forms save real data, so the site says in a persistent note, and in every confirmation, that
  Umbrista is a design project and not a real café.
- The scene follows the visitor's local clock instead of a fixed time, with a switch to see it at
  night, while the café's own hours belong to the fictional city.
- Staff view with a safe demo: reviewers can try it without a password, but a separate database role
  keeps them away from real data.

**Remember.** The reference work sets the level, never the look: no gates, moons-as-logos or jets.

## 2026-11-26: A repository without attribution traces

**Decided.** No commit, pull request, file, comment or document in this repository mentions the
tools used to help write it, and commits carry no attribution trailers. The working agreement is
written tool-neutral, in terms of two roles: the builder, who writes and explains the code, and the
owner, who reviews pull requests and approves checkpoints.

**Why.** The owner wants the project to stand on what it is and on what they can explain. Keeping
attribution out of the history from the first commit is far easier than rewriting it later, and
rewriting history is something the working agreement forbids without the owner's say.

**Practice.** Tool-specific instruction files stay out of the repository (they are git-ignored), and
the checks before a commit include a search of the docs and the commit messages for such mentions.

## 2026-11-26: The scaffold and the seven checks

**Decided.** The app starts as a plain Vite, React 19 and TypeScript project on Node 24, installing
only what the first task uses; the 3D, scroll and form libraries arrive with the tasks that need
them. CI runs four jobs (lint and types, unit tests, build, Playwright end-to-end) and a security
workflow runs three (CodeQL, `npm audit`, gitleaks). All seven become required checks on `main` and
`develop`.

**Why.** A small first dependency tree is quick to audit, and every later addition shows up as its
own reviewed change. Required checks only work once they exist and have passed at least once, so
protection comes after this task merges rather than before.

**What to remember.**

- Every GitHub Action is pinned to a full commit SHA with its version in a comment. A tag can be
  moved; a commit cannot. Annotated tags have to be dereferenced to find the commit they point at.
- gitleaks runs as a release binary checked against the release's checksum file, not as an Action.
- Every job has a time limit, so a hung run fails in minutes instead of GitHub's six-hour default.
- A test that proves "state resets between tests" needs two tests: one that changes the state and a
  later one that checks the defaults. A single test can't catch a missing reset.

## 2026-11-26: The brand board

**Decided.** From one board of options, the owner chose Logo A (a cup throwing a long shadow),
Palette 1 (navy ink with sodium-lamp orange), Type 1 (Big Shoulders Display with Atkinson
Hyperlegible Next) and the city of Calvessa. The invented currency, the voice rules and the motion
principles were approved with the board. The full values are in `docs/brand.md`.

**Why a board instead of one proposal.** Choosing between real options side by side, at real sizes
and in combination, is faster and more honest than reacting to a single design. The board's mock
first frame let each combination be seen in place; it is a flat sketch for that purpose, not the
landing page, which is built in 3D from Task 6 on.

**What to remember.**

- A mark has to be judged at 16 real pixels, not scaled down in the head. The board rasterised each
  favicon to a 16 x 16 canvas and enlarged it, pixelated, to show what a browser tab really shows.
  The chosen mark is the quietest of the three at that size, so its favicon gets a second look in a
  real tab before launch.
- Contrast ratios are computed with the WCAG relative-luminance formula, never estimated by eye.
- An invented currency, written as a word, keeps the prices from reading as a real offer.
- The city is invented but sits on real coordinates in a real time zone, so its sunset, and the
  café's opening time, can be computed for any day.

## 2026-11-26: Two clocks

**Decided.** The scene and the café keep separate clocks. The scene follows the visitor's own dusk,
guessed from the time zone (longitude from the offset, latitude fixed at 30 degrees), and is night
until 06:00 local. The café's hours belong to Calvessa: sunset from the NOAA solar equations, close at
03:00 in `Europe/Lisbon`. `shared/hours.ts` has no imports so the server can reuse it.

**What to remember.**

- Sunset is checked against published tables (timeanddate.com) within three minutes, for three places,
  plus a polar case that must return `null`. A formula that looks right is not evidence.
- "Tonight" does not change at midnight. At 01:30 café time the night that began yesterday is still
  the one in use, so `cafeNight` moves to the new date at 03:00.
- Lisbon changes its clocks at 01:00 UTC, so 03:00 local is never skipped or repeated, but it is
  02:00 UTC on one night and 03:00 UTC on another. Never add hours to a UTC date; ask `Intl` for the
  zone's offset at that instant, and test both change nights.
- The visitor's offset can be anything from -12 h to +14 h, with half and quarter hours. The estimate
  must always return a valid time and never throw.
- A visitor's choice that must not outlive the page lives in a small in-memory store read with
  `useSyncExternalStore`, so every component sees the same value and nothing touches storage.

## 2026-11-26: Going photoreal

**Decided.** The site's visuals are photoreal, at the level of the reference reels: generated
stills, a generated steam loop and a generated 3D cup, with live WebGL effects layered over them. The
owner chose this after seeing the first code-drawn mock-up of the landing page and saying it should
look real. ADR 0002 records the decision; `docs/brand.md` lists every generated asset.

**How it was decided.** A short look-development round, each asset on the owner's go: four
photoreal stills, an original cup modelled in Blender, a draft and then a 1080p steam loop, and a 3D
model of the cup made from one of the stills. A throwaway preview put them together as a landing
page, and the owner approved that direction.

**What to remember.**

- Judge visuals in place, not in isolation. The preview answered in minutes what a list of options
  could not.
- A clip loops cleanly when the same still is both its first and last frame; check the seam by
  comparing the first and last frames numerically.
- Generators may deliver HEVC video, which not every browser plays. Re-encode to VP9 WebM and H.264
  MP4, and keep a poster for reduced motion.
- Image-to-3D failed instantly on a 4096 px, 22 MB source and succeeded on a 1024 px copy. Failed jobs
  were not charged.
- Hosted Blender renders have a time limit: apply changes and render in separate steps, and keep
  preview renders small.
- A model's back and underside are guesses when it comes from one photo; check it from every angle
  before using it.

## 2026-11-26: Rain on glass, over a photograph

**Decided.** The landing's living background is one full-screen shader over the street photograph,
written for Umbrista: the photo is the world outside, the shader is the window. Rain refracts the
photo, a sodium lamp follows the pointer, the street recedes on scroll, and a grade moves between
overcast dusk and lamp-lit night. The pure parts (easing, the night step, the tiers, the crop) live
in `uniforms.ts` and were tested first; the first green run caught pointer easing landing a rounding
error past its target, now clamped.

**What makes rain on glass read as real.**

- Drops are lenses, not decorations. Each one shows a sharp, flipped view of the street, sampled from
  the opposite side of the drop, so it carries the photo's own colours.
- The edge sells it: a dark rim, heaviest along the thin top, and a faint bright crescent inside the
  bottom where focused light lands. A uniform ring makes soap bubbles instead.
- Big drops stick, then slip in short runs along a wandering path, stretching while they move. They
  wipe the mist in a narrow wake and leave beads at fixed places on the glass; the small droplets they
  pass are swallowed.
- Sizes are mostly tiny with a few full ones. Evenly sized droplets read as a polka-dot pattern.
- Restraint matters more than detail. Heavy mist, a big bloom around the window, and orange glints on
  every droplet each looked like a filter. What stayed: light mist that is thinnest over the lit
  window, glints only on drops big enough to hold one, warm light that spares surfaces already
  bright, and a hue-preserving roll-off so the window stays orange instead of clipping to white.
- Judge the look under the page's scrim, not only on the bare canvas. An overexposed window that
  glowed on its own turned muddy and blue-grey under the navy scrim.

**The cover-crop match.** The still uses `object-fit: cover`, centred. `coverUv(viewAspect,
imageAspect)` reproduces that crop as a UV scale and offset; the texture is the very file the still
loaded (its `currentSrc`, so it comes from the cache); its colour space is sRGB, tone mapping is off,
and the shader encodes its output back to sRGB. With the effect at intensity 0 the canvas and the
still differ by about 1 level in 255 on average, at 1440 px and on a 390 px phone screen. The
end-to-end test compares the two with each image normalised, so the grade cancels out but a shifted
or rescaled photo does not.

**Performance tiers.** Low draws the photo, the lamp and the grade, with no rain. Mid adds one size of
sliding drop and the droplets, with a one-tap mist. High adds a second, smaller drop size and a
four-tap mist. On a desktop GPU every tier holds 60 fps, also with the CPU throttled four times.
Headless Chromium's software renderer (SwiftShader) is a different world: any full-screen drawing
costs it 45 to 140 ms a frame, even a single texture lookup, while an empty canvas runs at 60 fps.
Frame rates from CI's software WebGL say nothing about real devices.

**What to remember.**

- A clean build and passing unit tests say nothing about how a shader looks. Screenshot it in place,
  crop and zoom, and compare frames over a few seconds.
- A page whose canvas redraws only on demand can be captured with a stale frame right after a style
  change. Playwright's `screenshot({ style })` applies the style for that one shot and waits for it.

## 2026-11-26: Rain on glass, second pass

**What changed after review.** The first pass was too timid for the owner's bar, a development-only
bug hid the canvas on resize, and software renderers were too slow to show.

**What to remember.**

- At night almost every pixel is near black, so a multiplied effect vanishes. Anything meant to be
  seen at night is added light: the lamp's halo, the light the condensation catches, the sky
  pinpoints and crescents on the drops. Spare the pixels that are already bright, or the lit window
  clips and turns muddy under the scrim.
- Water reads against mist. Heavier, blurrier mist made the drops, their wakes and their refraction
  visible; keeping it clear over the café window kept the photograph's heart sharp. A wider
  refraction puts a tiny orange window inside every drop near it.
- Random positions must not share random numbers with sizes: the droplets lined up in rows until
  the position had its own hashes, and two offset grids at different pitches removed the last trace
  of a lattice.
- Cache by source and never delete in an effect cleanup. React's development double mount runs the
  cleanup, so deleting the cached promise there made every later render suspend again and hid the
  canvas. Drop a cache entry only when it fails.
- An `<img>` element is not a safe texture source: its `width` follows the layout, not the file,
  and the upload overflowed the texture (a black canvas). An ImageBitmap copy, flipped for WebGL,
  has the file's own size and still needs no second download.
- Ask for `failIfMajorPerformanceCaveat` and check the renderer name too. CI's browser has only
  SwiftShader, so the tests opt back in through a test-only window flag.

## 2026-11-26: A menu you can hold

**Decided.** The menu becomes a 3D experience: a counter of drinks under the lamp to browse by
dragging, then a scroll-through bar where each drink rises into view, turns, and pours as the visitor
scrolls. Every drink is its own generated 3D model, made one by one on the owner's go. On the landing
page the hero cup now transforms as the visitor scrolls, from espresso to latte art to the last cup.

**Why.** The reference reels move the product with the scroll; a café's product is its drinks, so
the menu is where that motion belongs. Separate models give each drink its own vessel and character.

**What to remember.**

- Many models on one page only stay fast if just the drink on screen and its neighbours are loaded,
  with light versions for the overview.
- Generate the drinks as a family: the same studio set, light and angle for every still, so the models
  sit together on the counter.
- The menu must still work as plain text, for screen readers, reduced motion and devices without WebGL.


## 2026-11-26: Scroll-told chapters with Lenis and ScrollTrigger

**Built.** The landing's first chapter: a tall section whose stage sticks to the screen while the
visitor scrolls through it. Dusk holds, the lamps come on with the scroll, then the promise rises
letter by letter. Waiting for the owner's verdict on the feel.

**Decided, and why.**

- **The pin is CSS, the progress is ScrollTrigger.** `position: sticky` inside a section 2.25
  screens tall pins the stage from the first paint, so nothing moves or shifts when the script
  arrives. ScrollTrigger only reads the progress. Its own `pin` would wrap the stage in a spacer
  after load, which is a layout shift, and it would reparent the canvas.
- **One smooth scroll, one loop.** Lenis is driven from GSAP's ticker once GSAP loads, and every
  Lenis scroll calls `ScrollTrigger.update`, so the page and the animation move in the same frame.
  `useSmoothScroll` hands its loop over (`driveWith`) rather than running a second one, and lag
  smoothing is off so the two clocks never drift apart.
- **Two clocks stay apart.** "The lamps come on" is chapter progress (`uLamp`); the night grade
  (`uNight`) is still the visitor's clock or the switch.
- **The lamps scrub; the title is a cue.** Tied directly to the scroll, the letters would crawl or
  jump with the visitor's hand. Instead, crossing a point plays them in their own time (about
  1.15 s from the first letter starting to the last at rest), on the settle curve read from the
  CSS token, and scrolling back sinks them 1.8 times faster (about 0.64 s), both inside the motion
  band of 0.6 to 1.2 s.
- **Composition before effect.** The lit window sat behind the title and under the heaviest scrim,
  so the chapter's one moving idea was hidden. On wide screens the copy is now a low band with the
  opening time beside the title, and the scrim stops lower; on phones the crop is shifted
  (`object-position: 35% 50%`, followed by the canvas) to keep the window on screen.

**What to remember.**

- GSAP reads a CSS `translateY(105%)` as a pixel `y`. Animating `yPercent` on top of it left the
  letters 146 px low and invisible; set `y: 0` in both ends of the tween.
- Give Lenis one clock. Before the handover it had rAF timestamps (since the page started); GSAP's
  ticker time counts from when GSAP loaded, seconds lower. The first step after the handover was
  negative, the damping overshot by tens of thousands of pixels, and a smooth scroll in flight
  jumped to the top, which is the usual case, since the visitor's first wheel loads GSAP. The
  ticker now passes `performance.now()`, and a new driver is lined up with the last time given.
- GSAP's ticker runs on `Date.now`. A test clock that freezes the date (Playwright's
  `setFixedTime`) freezes Lenis too; use `setSystemTime`, which lets time flow.
- A custom property set on a container restyles everything inside it. Writing `--lamp` on the stage
  every scroll frame restyled every letter; it now goes only on the two elements that read it, and
  only when its value changes.
- Reading layout in a scroll handler (`getBoundingClientRect`, `getComputedStyle`) forces an extra
  style pass per scroll frame. Mark it stale and read once in the frame.
- A component that suspends on its first mount loses its memo. A compile promise keyed by the
  component's material was new on every retry, and the scene never finished loading. Key it by the
  shader variant instead; three shares one program between identical shaders.

## 2026-11-26: Finding the LCP and TBT

**Measured.** Lighthouse, mobile preset, on `vite preview`. Before this chapter the landing scored
about 0.69 on this machine, with a total blocking time near 3 s.

**What the traces showed, and what fixed it.**

- **The steam loop's poster** (58 kB) downloaded with the hero photograph and took half its
  bandwidth. A `<video poster>` loads at once whatever `preload` says; the poster is now set only
  when the loop nears the screen.
- **GSAP** stays off the first screen: its chunk loads when the page is idle or at the first sign
  of a scroll, and the title waits below its baseline until then.
- **Web fonts swapping in** re-wrapped the large title (CLS 0.055). The three first-screen font
  files are now preloaded from the HTML, by a small Vite plugin that knows their hashed names.
- **The first frame of the rain** took about 370 ms at 4x CPU, almost all shader compilation.
  `compileAsync` with `KHR_parallel_shader_compile` brought it to about 50 ms.

**Where it stands.** With the GPU off, as on CI's runner, the landing scores 0.96 to 0.99 (LCP about
2.3 s, CLS 0, TBT under 150 ms). With this machine's GPU the canvas mounts during the audit and the
score is about 0.80: the first WebGL context in a page costs 300 to 380 ms of main-thread time here
(the GPU process starting up), and Lighthouse multiplies main-thread time by four.

**Question to revisit.** Whether the canvas should wait longer (for the first interaction, or a
longer idle) on phones, trading a later rain for a quieter first few seconds.

## 2026-11-27: The landing complete and the hero cup (Task 9)

**Owner decisions, made while it was built.**

- The hero is the craft, full screen: the crema and its steam film edge to edge, the promise rising
  over it, low and left on a scrim. The street at dusk, with its rain and lamps, moves to the third
  chapter. The order is craft, cup under the lamp, dusk on the street, window, last cup.
- Media is always full-bleed. The steam loop had been a rounded card with a caption under it; the
  owner disliked it, and no chapter shows a boxed photograph or film again.
- Start the 3D later. The first WebGL context and evaluating three.js cost 300 to 380 ms of main
  thread on a GPU desktop, inside Lighthouse's blocking-time window.

**Decisions and why.**

- **One gate for everything not on the first screen** (`src/scene/gate.ts`). The 3D, the hero's
  film and the later chapters' pictures wait for the visitor's first intent (a pointer moving, a
  touch, a key, a wheel, a scroll) or for five quiet seconds after load. Lighthouse never shows
  intent, and its trace ends before the quiet runs out, so the first screen is measured alone.
  Waiting for the `load` event was not enough: Lighthouse's simulation does not model that wait,
  so pictures asked for after `load` still shared the poster's bandwidth in its sums.
- **The canvas fades in only once its scene has drawn.** Before, the fade started when the canvas
  mounted, often before its first frame, so part of it was spent on an empty canvas. A scene now
  calls `useSceneReady()` from its first drawn frame; the host then sets `data-live="ready"`.
- **The cup's still is rendered from the cup** (`npm run cup-still`), by the live scene in the pose
  it starts in, with a transparent background. The host's `swap` hides the still once the live cup
  has fully faded in, so the two are never seen together, and the canvas frames the same square the
  still is contained in (`containFov`), so the swap lands exactly.
- **One stage, sticky over four chapters.** The cup's stage is `position: sticky` for the length
  of its chapters, with a negative margin that gives its height back; the chapters scroll under it.
  The street keeps its own sticky pin inside that, for the lamps.
- **Physics that settles like light.** Each value relaxes towards its push with the exact
  exponential over the step, so the cup never overshoots and 30 and 60 frames a second agree.
- **The coffee is one disc and one shader.** three's physical material, with the colour written in
  `onBeforeCompile`: crema, milk marbling, a tulip in stacked crescents with a pull-through, and
  cooling, all from `liquidLook(progress)`. It takes the scene's lights, reflections and clear coat
  like the cup does.
- **The foot gap is fixed in the scene.** The saucer has an open centre and its top face stops short
  of the foot; a glazed disc under its inner edge closes the ring. Its size and height come from the
  model's vertices, so a regenerated model would still be measured, not guessed.

**What to remember.**

- `git mv` stages the rename immediately: the next commit takes it along, whatever that commit is
  about. Commit or unstage a rename with the change it belongs to.
- React's development mode mounts effects twice. A cleanup that disposes a three material, followed
  by its reuse, recompiles the program, and three's background compile then asks the driver about
  the old one ("Program object expected" warnings in development only).
- The shadow on an invisible table ends where the canvas ends, as a straight line. Fading the shadow
  by the fragment's distance to the canvas edge removes the line without shrinking the shadow.
- Meshopt's decoder is WebAssembly. The Content Security Policy needs `'wasm-unsafe-eval'` in
  `script-src` when it arrives.

**Questions to revisit.**

- The hero's film now starts on the first intent; a phone visitor who only reads sees the poster
  until they touch or five quiet seconds pass.
- The window chapter's photograph has its own cup in it, so two cups show there.

## 2026-11-28: The menu and the cart (Task 10)

**Decisions and why.**

- **One canvas for the counter, one for the bar.** Nine canvases (one per drink) would be nine WebGL
  contexts, and browsers drop the oldest past about sixteen. The counter draws every drink's light
  model in one canvas; the bar has one sticky canvas over its sections, like the landing's cup
  stage, holding only the drink on screen and its neighbours.
- **The counter's scene works in CSS pixels.** The camera is placed so that the plane through the
  drinks shows the canvas exactly, so a drink stands over its place in the listbox whatever the row's
  scroll. The listbox is the real control (keys, taps, the accessible names); the scene follows it.
- **Scroll frames re-render nothing.** The bar's progress, the turns and the counter's row live in
  `src/menu/barProgress.ts`, outside React. The scenes read them in their frame loop and are woken
  through listeners; React renders the bar again only when another drink comes on screen, to change
  which models are loaded. A drink's pose is a pure function (`drinkPose`) that writes into one
  object, so the frame loop allocates nothing.
- **Draw on demand.** The menu's scenes move only with the scroll, a turn or the row, so their hosts
  run R3F on demand (`onDemand`) and the frame loop idles whenever nothing moves.
- **Load late, free later, and only where the visitor settles.** Each model loads when a scene
  first asks for it, and is disposed eight seconds after nothing draws it. The bar changes which
  models it holds only after 150 ms on one drink, so a flick down the bar loads where it lands,
  not every drink it passes; a load that lands after the visitor has moved on is freed too.
- **The menu keeps its own model cache.** Sharing drei's would let the menu free the landing's
  hero cup (the same file). Its own cache can free anything it holds without touching the landing.
- **No pour** (controller ruling, 2026-11-28). The owner rejected a drawn milk "stick" on the hero
  cup (2026-11-27), so a thin pour drawn into the drinks goes against an owner decision. The models
  are single meshes with the drink baked in; each drink rises, turns and warms under the lamp
  instead.
- **Live is per drink.** One flag for the whole bar hid every still as soon as any drink drew, so
  a drink still loading showed nothing. Each section now waits for its own drink's first frame.
- **Stills first.** The counter shows its drinks' stills from the first paint (the controller's
  look found it empty until the visitor moved); the bar's photographs below the first screen wait
  for the visitor's first intent, as the landing's do.
- **Light for food, not for a street.** The landing's orange key against a strong blue fill made
  white cups and milk a muddy blue-grey and Fog Line rust. The menu has its own light: a warm
  ambient, a soft near-neutral fill, a less saturated lamp and a warm window in the reflected room
  (the numbers and reasons are in `MENU_LIGHT`, `src/menu/sceneParts.tsx`). Both scenes look down
  at 27 degrees, so the coffee's surface shows.

**What to remember.**

- A sticky element with a negative bottom margin (to give its height back) can stick a whole screen
  past the end of its parent: the bar's last drink ran over the night snacks' heading. A sticky
  element inside an absolutely placed track that covers its section stops exactly at the end.
- React retries a component suspended on `use(promise)` inside `act` only if that `act` is awaited;
  a test that renders synchronously never sees the load land.
- Sharing a cached glTF scene between two canvases does not work: an object has one parent. Each
  scene clones the nodes, which shares the geometry, materials and textures.
- The hero cup's loader moves its shared scene to stand it on the table. Measuring a model's bounds
  in its own frame keeps the menu's copy right whichever page loaded it first.
- oxlint's React rules refuse mutating a value a hook returned, even inside `useFrame`. Mutate a
  `ref`'d group around it instead.

**Questions to revisit.**

- Night Ferry and Low Tide still read frosted; a transmission material on their glass needs a look
  on a GPU before it is worth its cost.
- The menu's frame times, with a drink on screen and while flicking along the counter, need a short
  look on a machine with a GPU.

## 2026-11-28: Brew-your-own (Task 11)

**Decisions and why.**

- **The same cup, not a copy.** `BrewCup` is the hero cup with a `source` for its coffee: the
  model, glaze, lamp, shadow, warm-up and hand-off from the still are the landing's own code. The
  landing never passes a source, so its cup takes the path it always did.
- **Photographed, not drawn** (owner, 2026-11-27). The drink picks one of the three coffee
  photographs: the crema without milk, the milk blooming through it for a spot of foam, the rosetta
  for poured milk. One photograph at a time, never two held half and half, which would show two
  pours ghosted over each other; the 0.6 s ease cross-fades them only while it runs.
- **Roast as a grade, not a new picture.** The roast and beans shift the photographs' browns
  through a tint after their grade, using the same `lqGrade` that leaves the milk white. The tint
  is the ratio of the drink's crema to the house espresso's, in linear light, raised to 0.6, so a
  light or dark roast moves the photograph without turning it into a flat beige or a dull brown.
  The house espresso's tint is exactly 1, and the shader skips the tint at (1, 1, 1): the landing's
  pixels cannot change.
- **The look is pure and tested; the uniforms are an adapter.** `brewLook` describes the drink in
  palette colours and amounts (what the server and the tests can reason about); `brewSurface` turns
  that into the cup's liquid look and tint. Neither knows about three.
- **Every pull carries a crema.** The methods are all pulled on the bar's machine (ristretto,
  espresso, lungo, long black), because a pour-over has no crema and there is no photograph of a
  bare coffee surface. Drawing one would go against the owner's decision.
- **One announcement per change.** The live line is one string in one text node, `aria-atomic`,
  and it leaves out the visitor's name, so typing a name says nothing and each choice is said once,
  with its new price. A test counts the mutations.
- **The same drink twice is one line.** A brewed line's id is built from its choice and name, so the
  cart's reducer adds the quantities, as it does for menu items; another drink is another line.

**What to remember.**

- `MutationObserver.takeRecords()` reads the pending records synchronously, so a test can count
  exactly what one change did to a live region without waiting for the observer's microtask.
- GLSL compares whole vectors with `==` and `!=` (a single bool), which makes a uniform-driven
  skip cheap and exact: `mix(gain, vec3(1.0), s)` with a gain of one is not guaranteed to be
  exactly one in every driver's arithmetic, but skipping it is.

**Questions to revisit.**

- The tint's strength (0.6) and the palette ends are chosen by numbers, not seen: the owner's PC
  cannot render. A look on a GPU at a light, medium and dark roast, with and without milk, should
  settle them.
- The cup's tilt, spin and splash controls could come to this page too (optional in the rulings).

**Fix round 1** (the controller's look in Brave, day theme, and the review's minor points).

- **A still is only boxless on the background it was made for.** The cup's still carries the
  lamp's shadow on the table as a faint darkening out to its edges: invisible over the landing's
  dark photographs, a dark box on Brew's plain page. A soft elliptical mask on the whole host (the
  still and the canvas) clears the edges; it was sized from the still's own alpha, so the cup and
  saucer stay solid.
- **A ratio cannot carry a hue it does not have.** The brand's two cremas are close in hue, so a
  tint following their ratio only brightened or darkened the photograph, and under the sodium
  lamp both ends read the same rust-orange. Each end now has a target colour chosen for what it
  should read as (pale golden hazel, deep brown), and the house espresso stays exactly at 1.
- **One announcement is one batch.** With the total on its own line, a change edits two text
  nodes. A mutation observer is called once for everything changed in one task, so the test counts
  its calls, not its records.

## 2026-11-30: Story, Visit, Journal and Privacy (Task 12)

**Decisions and why.**

- **Posts are code, not a CMS.** Each journal post is a `.tsx` file exporting its slug, title,
  ISO date, summary and a `Body` component (spec, non-goals: copy lives in the repository). A body
  can hold a real `Link`, and the type checker sees every post. `POSTS` sorts itself newest first,
  so adding a post never depends on where it is written in the list.
- **A post that does not exist is the 404, not an empty post.** The post page looks its slug up
  and renders the not-found page itself when there is none, so a mistyped address says plainly
  that nothing is there, with the way home.
- **Dates are calendar days.** A post's date is a day, not an instant, so it is read and shown in
  UTC: `new Date('2026-11-07')` shown in a visitor's own zone west of Greenwich would be the 6th.
- **One café clock.** Visit's hours use the same `cafeNight`, `openingWindow` and the landing's own
  formatter (`cafeClock`, now exported) as `OpeningTime`, so the two can never disagree, and after
  midnight "tonight" is still the night that began the day before.
- **The map is part of the page.** An inline SVG in the brand's tokens, so it follows night and
  day with no second drawing, costs about 3.5 KB, and makes no request (no tiles, no fonts but the
  page's own). To assistive technology it is one image, named and described by its visible
  caption, which says everything the drawing shows.
- **Never boxed, on a plain page too.** Story's photographs run the full width with their top and
  bottom faded by a mask, the way Brew's cup is masked: no frame, corner or shadow. The band holds
  its aspect ratio before the image arrives, so nothing shifts.
- **The privacy notice is tested word for word where it matters.** The retention values, where the
  data lives, the issue link and the warning are each asserted, so a later edit cannot quietly
  change a promise.

**What to remember.**

- A `<section>` is a `region` landmark only when it has an accessible name; `aria-labelledby` its
  heading gives it one, and lets a test find each part by its title.
- `toHaveAccessibleDescription` checks what `aria-describedby` actually resolves to, which is the
  sure way to test that a drawing is described, not only labelled.

**Questions to revisit.**

- The map's labels are small on a phone. The caption carries everything they say, but a narrow
  layout of the drawing (or fewer, larger labels) could be worth it after a look in a browser.
- The document title of a post is "Journal · Umbrista", not the post's own title: `titles.ts`
  knows paths, not posts, and teaching it the posts would pull the journal into the first bundle.

**Fix round 1** (the task review and the controller's look in a browser).

- **A page can own its title.** A plain effect in a page loses to the shell's, which runs after
  its children's. The shell now keeps a claimed title with the path it was claimed on and uses it
  only on that path, so a leaving page never names the next one. The journal's 404 is "Not found",
  and each post carries its own name. (This settles the question above about post titles.)
- **Place labels by arithmetic when you cannot look.** Each label's box was worked out at the size
  it has on a 375 px phone (0.58 em a letter, cap height about 0.72 em) and kept clear of every
  other box and of every line's stroke; minor labels hide below 40rem and the caption carries them.
- **Opacity is a contrast setting.** Streets at half opacity fell under 3:1 by day; drawn at full
  strength in the quiet text colour they are 6:1 or more. The day crema (4.47:1) is too faint for
  text, so the day tram label takes Slate.
- **A notice has to be true about the plumbing too.** Rate limiting needs the visitor's network
  address, so the notice now says what is kept (a keyed hash, never the address) and for how long
  (24 hours), and names Vercel's own request logs. Both are binding on the backend.
- **Copy must follow the clock.** "Tonight we open at 17:16" reads wrong at 22:00; the line now says
  "Open tonight since 17:16" once the café has opened.

## 2026-12-01: The backend foundation (Task 13)

**Decisions and why.**

- **The demo is kept apart by the database, not by the code.** Two roles: `umbrista_app` has the
  real tables in `public` and no privilege at all on the schema `demo`; `umbrista_demo` has only
  the `demo` tables. A staff function that picks the wrong table in a demo session gets
  "permission denied", not real data. The demo role still needs to know whether its own session is
  live, and sessions are real data, so it asks through `demo_session(token_hash)`, a
  `SECURITY DEFINER` function that runs with the owner's rights but answers only yes or no, only
  for demo sessions, with its `search_path` fixed so it cannot be pointed at other objects.
- **Roles have no password in the migrations.** A password in a migration would be in a public
  repository. The owner sets them out of band (Neon, Task 17); the test harness sets throwaway
  ones derived from `TEST_DATABASE_URL`, so every test file in a run agrees without writing one
  down.
- **The rate limiter cannot store an address.** `visitorKey` returns an HMAC-SHA-256 of the
  network (an IPv4 address, or the IPv6 /64, which is what one household or phone holds) under a
  server-only secret; without the secret it throws, and nothing is counted or stored. `hit` then
  refuses any key that is not 64 hex digits, and the table's own check does too, so a raw address
  passed by mistake fails three times over. A plain SHA-256 would not do: there are only four
  billion IPv4 addresses, and hashing them all takes minutes.
- **One statement counts a call.** `insert ... on conflict do update` takes the row's lock, so
  twenty callers at once are counted one after another and exactly `limit` are allowed. A read
  and then a write would let several callers read the same count. Each hit also deletes up to a
  hundred rows older than 24 hours, which keeps the promise in the privacy notice without a
  long delete on a visitor's request; the nightly job (Task 16) sweeps the rest.
- **Error replies are a closed list.** `fail` takes one of the fixed `MESSAGES` (the type says so)
  and replaces anything else, at run time, with the generic message for the status; every 5xx says
  only that something went wrong. An error's text can then never reach the page by accident.
- **Strict schemas, and no prices from the page.** Unknown fields are refused rather than dropped,
  so a typo in the page or a probe is visible. An order names menu ids and a brew's options; the
  server prices them from `shared/menu.ts` and `brewPrice`.
- **Each database test file has a database of its own,** created empty, migrated, and dropped,
  so "applies to an empty database" is true every run and two files never see each other's rows.
  Roles are shared by the whole server, so creating them and setting passwords happens under one
  advisory lock.

**What to remember.**

- Vitest's `projects` let the page code run under jsdom with its browser stubs and the server code
  under plain Node, in one `npm test`.
- A skipped test must not look like a passing one: the database suites carry the reason in their
  names when `TEST_DATABASE_URL` is unset, and under `CI=true` the harness fails instead of
  skipping.
- `CREATE TABLE ... (LIKE ... INCLUDING ALL)` copies columns, defaults, checks and indexes, but not
  foreign keys, which the demo's `order_lines` adds itself.

**Questions to revisit.**

- The phone check allows digits, spaces and `+ - ( )`, 7 to 20 characters, and asks for at least 7
  digits; it does not try to validate numbers per country.
- The Postgres image in CI and in `docker-compose.yml` is `postgres:17`, a moving tag, where the
  actions are pinned by commit SHA. A digest pin would be stricter.

**Fix round 1** (the task review).

- **`now()` is the transaction's start, not the statement's moment.** Under twenty concurrent
  callers, one could see a window that started "after" its own `now()`, and report a wait of 3601
  seconds on a 3600-second window; the wait is now capped at the window.
- **Default privileges cannot be taken away per schema.** `EXECUTE` for `PUBLIC` on new functions
  is a global default, and `ALTER DEFAULT PRIVILEGES IN SCHEMA` only adds to the global defaults,
  so revoking it needs the global form.
- **Clear a role attribute only when it is set.** On Postgres 16, changing `SUPERUSER` or
  `BYPASSRLS` needs the attribute yourself, even to write "no"; Neon's owner is not a superuser.
- **A housekeeping step must not fail the request it rides on.** The sweep's failure is ignored,
  and it re-checks the age of what it deletes.
- **A URL's host is not the only host.** pg reads `host` and `hostaddr` parameters over it, so the
  test harness refuses them.
- **Invisible characters are characters.** Names now refuse format characters (`\p{Cf}`, bidi
  overrides, zero-width ones) as well as control characters; `trim()` already strips a leading or
  trailing byte-order mark.

## 2026-12-01: Reserve, order ahead and join the list (Task 14)

**Decisions and why.**

- **One shape for every action.** The three functions differ only in their schema, their café
  rules and what they store, so `server/action.ts` holds the order of checks once: method, key,
  body, schema, an earlier reply, the café's rules, the rate limit, then the record. The order is
  deliberate. A repeated key is answered before the rate limit, so a visitor retrying after a lost
  reply is not punished for it, and before the café's rules, so a reply already given still stands
  a minute later when the pickup time would now be too soon.
- **The key is claimed in the same transaction as the record.** `insert ... on conflict do nothing`
  on the key's primary key makes a second, concurrent request wait for the first transaction; when
  it commits, the second finds the key taken and reads the stored reply. A "check, then insert"
  in two steps would let both requests through.
- **A key is bound to its request.** The stored `request` is an HMAC of the checked body under the
  server's secret. Without it, a reused key with other details would hand back someone else's
  code. Keyed, not a plain hash, because a phone number has few enough digits to guess.
- **The rules live in `shared/booking.ts`, on the café's clock.** The page offers only times the
  server will accept, from the same functions, and the server checks them again. `cafeTime` puts a
  time before 03:00 on the next morning of the same café night, which is what makes 01:30 "tonight"
  and 03:10 "after closing".
- **The server prices orders.** The schema has no field for a price, a total or a line's name;
  `priceOrder` looks every line up in the menu or prices the brew from its options, and the
  confirmation shows the server's total.
- **The functions take their clock and pool as arguments.** The default export uses the real ones;
  tests and the e2e server pass a fixed clock. The forms' end-to-end test sets the same moment in
  the browser (`page.clock.setFixedTime`), so it never fails in the last minutes before 03:00.
- **The forms' e2e server is its own.** The other end-to-end tests keep running on `vite preview`;
  `e2e/api-server.ts` serves the same build with the handlers on one origin, as Vercel will, on a
  second port. Each test reads the database afterwards: code that compiles and renders can still be
  unwired, and only the database shows it.

**Concepts.**

- Idempotency keys: the client makes the key, keeps it while the details are unchanged, and makes
  a new one when they change. The server stores the first reply under it.
- A savepoint undoes part of a transaction: a code clash rolls back only that insert, and the
  idempotency claim made earlier in the transaction stays.
- `ON CONFLICT ((lower(email)))` names an expression index as the conflict target.

**Security lessons.**

- Requiring `Content-Type: application/json` means a plain cross-site form cannot post to the
  functions (it can only send form encodings without a preflight).
- A failure log names the error's kind and code, never its message: a Postgres message can carry
  the values of the row it refused.
- Field messages come from the schema, never from the request: an unknown field's name is not
  echoed back.

**Debugging lessons.**

- gitleaks reads a made-up UUID assigned to `KEY` as a generic API key (it is long and random
  enough). Once pushed, it stays in history, so the fix is a `.gitleaksignore` fingerprint
  (`commit:file:rule:line`) and a low-entropy value from then on.
- A component's `useEffect` after an update outside `act` (here, after an awaited fetch) can run a
  moment after the DOM appears; a test of focus waits for it.

**Questions to revisit.**

- Whether Vercel's bundler resolves the functions' extensionless imports under `"type": "module"`
  (Task 17's first preview deploy will show it).
- The pickup lead is 10 minutes on the server and the page offers times 15 minutes ahead; the owner
  may want different values.

## 2026-12-02: The landing's hero sequence (Task S3)

**Decisions and why.**

- **One stage, four chapters.** The hero film is one continuous shot (espresso, pour, rosetta, the
  last cup), so it plays across chapters 2 to 5 on one sticky stage rather than being cut per
  chapter. The stage is laid behind the chapters with a negative margin, as the 3D cup's was, so
  the page's layout and the chapters' scroll positions did not move.
- **A derived store, not a second writer.** The choreography still writes only `journeyProgress`;
  `heroProgress` maps it with `heroAt` and tells the player only when the mapped value changes.
  Through the craft film the journey moves but the hero stays at 0, so nothing redraws there.
- **Cover on landscape, contain on portrait.** The film is 16:9: covering an upright phone would
  crop the cup and saucer, so there it is letterboxed on the page navy (the player leaves the bars
  clear), in the upper part of the screen with the headlines below.
- **Stills, not a stopped player, without motion.** Under reduced motion there is no canvas and no
  store subscription at all: each chapter has its own `<img>` of the frame at its middle, with its
  own description, and the same happens if the choreography's chunk fails to load (otherwise the
  stage would stand at frame 0 for every chapter).

**Concepts.**

- `position: sticky` with a negative bottom margin equal to the element's height: the element
  takes no room in the flow, so later siblings start where it starts and scroll over it while it
  stays pinned.
- Positioned elements with `z-index: auto` paint in document order, so chapters that come after
  the stage in the DOM sit over it without any z-index.

**Debugging lessons.**

- In a test, opening the intent gate and reporting the player on screen must be two separate
  `act` calls: the player only starts watching for the screen in the effect that runs after the
  gate opens, so an intersection reported in the same `act` reaches no observer.

**Questions to revisit.**

- The scrim's strength and the copy's width over the covered film were set without seeing the page
  (no local renders on this machine); the owner should look at them on a wide screen and a phone.
- Whether the copy column (34% of a landscape screen) and the cup right of centre read well on
  very square screens (below about 1.22:1 the saucer's left edge can reach the column).

**Fix round 1 (review and a look in a browser).**

- **Measure and pin in the same place.** The journey is measured at the middle of the screen
  (ScrollTrigger `top center` to `bottom center`), but a sticky element pins at the screen's
  edges. With the stage's whole height given back, it pinned half a screen after the hero had
  started and let go half a screen before it ended, so the first and last 15 frames played while
  it slid. Giving back half its height, and adding half a screen after the last chapter, lines the
  pin up with the measurement. The half screen is a box inside the journey, not padding: a sticky
  element stays inside its parent's content box, so bottom padding would not lengthen the pin.
- **A dark film needs a dark page under it in both themes.** By day the page colour is light, so
  the stage and its scrim laid a grey wash over the night frames. Re-declaring the night colour
  roles on `.journey` keeps everything inside dark and its text light, because every colour there
  reads a custom property; `color` itself must be set again too, since it is inherited as a
  computed value from `body`.
- **Letterbox bars read as a box.** On an upright screen the film now takes its own 16:9 box at
  full width with its top and bottom faded, instead of a taller box with navy bars.
- **Keep text off the subject by geometry, not by scrim.** At about 800 px the headline ran over
  the cup's rim. The film's box now sits a fifth of the screen to the right (its left edge faded)
  and the copy keeps to a 34% column on the left: the saucer spans 28% to 72% of the frame, so the
  column ends before the saucer on any screen at least 1.22 times as wide as it is tall.

## 2026-12-02: The menu's drink turns (Task S4)

**Decisions and why.**

- **Each drink's turn comes from its own section.** The bar already wrote one progress for the
  whole bar (`barProgress`, in drinks). Each drink maps it to its own turn with `mapStore`, once
  round from the bar at `index − 0.5` (its section's top reaching the bottom of the screen, for a
  section one screen tall) to `index + 1.5` (its foot leaving the top); fix round 1 below moved the
  phase so the front faces the visitor at the middle. Sections are at least a
  screen tall, so that span always covers the whole time the drink can be seen. The value is
  rounded to the frame before comparing, so the player hears of it only when the frame changes.
- **The bar's progress runs on past the end.** It used to stop at the number of drinks, so the
  last drink would have frozen three-quarters round while its section was still on screen. It now
  runs on for one more section, as it already started a section early before the bar.
- **Invert the mapping, not the clip.** The clips turn each drink to the left as they play (the
  cup's handle comes round from the right to the front). A turn to the right, and scrolling down,
  should match the old 3D bar (whose angle grew with the scroll and with "Turn right"), so both play
  the clip backwards: the scroll maps to `1 − turn`, and the hand turn's offset is read negated, so a
  drag to the right moves the drink's front to the right, under the finger.
- **Only near drinks mount a player.** The drink on screen and its neighbours mount
  `FrameSequence`; leaving unmounts it, which releases the frames. The others are a plain lazy
  `<img>` of frame 0, at the same tier and in the same square, so the player arriving moves
  nothing and fetches no new still. Under reduced motion every drink mounts the player, which is
  then only its still and buttons, so every drink can still be stepped round.
- **Wait for intent, as before.** Nothing of a drink is in the first paint; the page's largest
  paint stays the heading and its text.

**Concepts.**

- A derived store that listens to its source only while it has listeners costs nothing for the
  six drinks that are not playing: they never subscribe.
- `useSyncExternalStore` with a do-nothing `subscribe` reads a store once and never re-renders
  from it, which is how a reduced-motion drink avoids following the scroll at all.
- `container-type: size` brings layout containment, which makes the element a stacking context:
  a `z-index` inside it cannot lift a child above a sibling outside it. Letting the pointer through
  the overlapping copy (`pointer-events: none` on the container, `auto` on its lines) keeps the
  turn buttons reachable without changing what is painted on top.

**Debugging lessons.**

- A loader's `release` clears every image's `src`, so a test that wants to know which sequences
  were asked for must record them before the player that asked goes away.

**Questions to revisit.**

- Whether one turn over two screens of scroll feels right, and whether the turn buttons under
  each drink sit well on a short phone, were set without seeing the page; the owner should look.

**Fix round 1 (review).**

- **Face the visitor at the middle.** The first phase put frame 0 where the section entered, so a
  centred drink showed the mirror view (frame 30) and a jump from the counter cross-faded from the
  still to the far side. Shifting the phase by half a turn (`(progress − index − 0.5) / 2`, wrapped)
  puts the approved still at the middle of the screen; the swap between the lone still and the
  player now happens half way round, off screen.
- **Unmounting what holds focus drops focus to the page.** A drink's player unmounts when it is
  far, taking a focused button with it (WCAG 2.4.3). A section that holds focus now keeps its player
  (`focusin`/`focusout`, ignoring moves within the section and the window losing focus).
- **State that must outlive a child belongs to the parent that does not unmount.** The hand turn
  moved from the player to `DrinkStage`, so it survives the player going and coming back.
- **Derive the coarse value once.** Nine near-checks reading the raw scroll progress ran on every
  scroll frame; one `mapStore` of the drink on screen tells them only when it changes.
- A test comment that promised a release now asserts it: the far drink's frames are asked for, then
  their sources are cleared when it goes.

## 2026-12-02: Brew's cup for the chosen milk (Task S5)

**Decisions and why.**

- **Only the milk moves the picture** (owner decision). There are three cup films (`cup-crema`,
  `cup-bloom`, `cup-rosetta`), so `sequenceForMilk` in `src/scene/cup/brewSurface.ts` picks one:
  no milk the crema, a spot of foam the bloom, whole or oat the rosetta, anything unknown the crema.
  The beans, roast and method still change the live description and the price, which stay exactly
  as they were.
- **No scroll on Brew.** The cup rests at frame 0, its front, on a constant progress store; only the
  visitor's turn moves it. The turn is read negated, as on the menu, because every clip turns the
  cup to the left as it plays.
- **One turn for every cup.** The three films were shot from the same angle on the same set, so a
  frame index is the same angle in each. The turn store is held by the component that never
  unmounts and passed to whichever cup is showing, so a new milk keeps the angle, and the new cup's
  frames load nearest that angle first.
- **Cross-fade only once the new cup has drawn.** Until its first frame arrives, the new player
  shows its frame-0 still, which would flash the cup's front through a turned cup. So the old cup
  stays on top, out of the keyboard's and the reader's way (`inert`, `aria-hidden`), until the new
  figure reports `data-live="ready"`, then fades out over 0.4 s and unmounts, releasing its frames.
  Before the visitor's intent no frame can load, so it fades at once to the new still; if the
  frames are slow it fades anyway after a second. A change during a fade drops the oldest cup, so
  there are never more than two. Under reduced motion the new still replaces the old at once.
- **The 3D cup leaves Brew.** `BrewCup.tsx` and its test are removed; Brew no longer imports
  `SceneHost`. The roast's grade tint (`brewSurface`, `blendBrew`) had no other user and went with
  it; `HeroCup`, `SceneHost`, three and the models stay until S6.

**Concepts.**

- Two layers in one grid cell (`grid-area: 1 / 1`) stack without absolute positioning, and the
  cell keeps one layer's size, so a cross-fade moves nothing.
- Keying the layers by sequence and rendering them in a fixed order means a cup that changes from
  leaving to current (the visitor picks its milk again mid-fade) keeps its player, canvas and
  loaded frames; nothing remounts.
- Adjusting state during render when a prop changes (`if (shown !== current) …`) starts the fade in
  the same render as the new milk, with no extra commit showing one cup alone.

**Questions to revisit.**

- Whether the old cup should wait for the new one's first frame (as now) or fade at once was
  decided without seeing it; the owner should look at a milk change on a slow connection.

**Fix round 1 (review).**

- **Decide what leaves from what is visible, not from the last state.** The first version always
  sent the previously chosen cup away. During the wait that cup is an undrawn layer underneath, so
  a second change (arrowing down the milk radios passes through every option) cut the visible,
  turned cup without a fade and put the intermediate cup's front-facing still on top. Now a waiting
  cup stays the leaving one and only the undrawn layer is replaced; picking it again cancels.
- **Test the path visitors take.** Choosing a milk is itself intent (`pointerdown`, `keydown`), so
  every real change happens with the gate open. The first tests changed the milk without intent,
  taking a fallback branch where every fade starts at once, so they could not see the bug and never
  exercised the 1 s cap. The new tests open the gate first and keep the new cup's frames unloaded.
- **Swap a picture's source rather than its element.** A new `<img>` is blank until it loads; the
  same `<img>` with a new `src` keeps showing the old picture meanwhile. Under reduced motion the
  cup is now one layer with a stable key.
- `vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] })` with `vi.getTimerCount()` proves an
  unmount leaves no timer behind; React 19 no longer warns about state set after unmount, so a
  warning cannot.

## 2026-12-02: Removing the 3D (Task S6)

**Decisions and why.**

- **Delete by importer, not by folder.** A file went only once `git grep` showed that nothing
  outside the set being removed imported it. `src/scene/` was not emptied: `gate.ts` (the intent
  gate every sequence waits on), `journey/chapters.ts` and `journey/progress.ts` (the landing's
  journey) and `cup/brewSurface.ts` (Brew's `sequenceForMilk`) still have importers, so they stay,
  and in place: moving them would have mixed a rename into a removal.
- **Exports that only the 3D read go too.** `chapters.ts` kept its chapters and `chapterAt`, but
  lost the camera path (`camera`, `Orbit`, `CUP_REST`, `orbitAt`) and the street's lamps (`DUSK`,
  `lampAt`, `lampsAt`); `progress.ts` lost `useJourneyProgress`. Their only readers were `HeroCup`,
  `Journey` and `liquidLook`.
- **Media goes when nothing reads it.** The drinks' stills and the cup's still stopped being shown
  in S4 (each drink's place is frame 0 of its turn), and the coffee-surface textures only ever fed
  the 3D cup's shader. They leave `public/media/`, the manifest (its texture kind with them) and
  `scripts/media.mjs`; the snacks' stills, the street, the window and the crema stay. The masters
  stay in `media-src/`.
- **Dependencies removed without installing.** `npm uninstall <packages> --package-lock-only`
  rewrites `package.json` and the lockfile and touches nothing in `node_modules/`, so the owner's
  PC did no install; CI's `npm ci` is the real proof. Checked by comparing the two lockfiles'
  package lists: 235 entries removed, none added, none upgraded.
- **No more SwiftShader in e2e.** Playwright launched Chromium with a software WebGL only so the 3D
  host could mount in CI. No page asks for WebGL now, so the flags went.

**Concepts.**

- **Tree shaking already did most of it.** Once S5 merged, nothing reachable from `main.tsx`
  imported three, so the production bundle should already have been free of it; this task removes
  the source, the tests and the install weight rather than shipped bytes. The pull request records
  CI's JavaScript sizes before and after, which is the check of that claim.
- **`--package-lock-only`** is how to change dependencies on a machine that cannot afford an
  install: the lockfile is resolved from the registry metadata alone.
- **A test stub outlives its reason.** `src/test/setup.ts` faked a WebGL context for every test;
  with no WebGL user left it now returns no context at all. jsdom has no canvas of its own, so a
  test that draws still stands in a 2D context itself (`src/test/frames.ts`).

**Questions to revisit.**

- The chapters' `still` and `loop` fields (the street and window photographs on chapters 3 and 4)
  are no longer read by the landing, which shows hero frames there; they are data, not 3D, so they
  stayed. Whether to drop them is a small landing clean-up, not part of removing the 3D.
- Three page tests still assert there is no `[data-scene-host]` on the page. They can never fail
  now; they were left as they are rather than weaken the suites in a removal.

## 2026-12-02: Staff sign-in and the staff view (Task 15)

**Decisions and why.**

- **Sessions on the server, a random token in the cookie.** The cookie holds 32 random bytes and
  nothing else; the database keeps only their SHA-256. Signing out deletes the row, so a copied
  cookie stops working at once, which a signed token (a JWT) cannot do without a deny list. SHA-256
  is enough here, unlike for passwords: the token has 256 bits of randomness, so there is nothing
  to guess, and the lookup must be one indexed equality.
- **A fixed 7 days, never renewed.** The privacy notice says staff sessions last 7 days; sliding
  renewal would make that untrue.
- **The same work for an unknown email.** Sign-in always runs one bcrypt compare: against the
  staff member's hash, or against a dummy hash at the same cost. Without it, an unknown email
  answers in microseconds and a known one in a quarter of a second, and the difference lists the
  staff. The test counts the compares with a spy through the real handler instead of timing them:
  timing tests are flaky on shared CI runners, and the property is "one compare each", not "about
  equal milliseconds".
- **The rate limit before bcrypt.** Every attempt counts, wrong or right, before the expensive
  compare, so the limit also caps the CPU a guesser can spend.
- **Who and when in the same statement as the status.** `update ... set status, status_changed_at =
  now(), status_changed_by = $staff where id = $id and status = any($allowed)` makes the change and
  its record one act, and the `status = any(...)` guard means a status never moves backwards even
  if two staff press at once. Setting the status a record already has is a 204 that changes
  nothing, so a double press is harmless.
- **The app role narrowed.** 0001 gave the app role `UPDATE` on whole tables. Migration 0005 takes
  that back on reservations and orders and grants only the three status columns: a bug in a
  function now cannot rewrite a guest's name or an order's total.
- **One place for the demo.** `recordsFor` in `server/staff.ts` decides which records a session may
  touch. Task 16 changes that one function; until then a demo session gets none, so it can never
  see real rows.

**Concepts.**

- bcrypt's cost is a power of two: cost 12 is 4096 rounds of its key setup. Tests use cost 4 to stay
  quick; the dummy hash and production use 12. bcrypt reads only the first 72 bytes of a password,
  so `create-staff` refuses longer ones rather than silently ignoring the rest.
- `SameSite=Lax` keeps the cookie off another site's POST, and the `Origin` check refuses such a
  POST even where a browser treats SameSite differently: two independent locks.
- Column privileges: `GRANT UPDATE (a, b) ON t` lets a role change only those columns; `UPDATE ...
  WHERE` also needs `SELECT` on the columns it reads, which the app role has.
- React 19 places a `<meta>` rendered anywhere in a component into the document head, so a single
  page can say `noindex` without touching `index.html`.

**Security lessons.**

- A sign-in reply must not say which half was wrong. The same 401 body for both, the same work for
  both, and nothing in the log (the failure log names the error's kind and code only).
- A cookie that scripts cannot read means the page cannot know whether it is signed in; it asks
  `GET /api/staff/me` on arrival instead.
- A terminal prompt for a password must mute the echo, and must not accept the password as an
  argument (it would land in shell history and the process list).

**Debugging lessons.**

- A test's `afterEach` that removed React's hoisted `<meta>` from the head broke React's own
  unmount (it tried to remove a node already gone). Leave elements React manages to React.
- oxlint's React rules flag a ref written during render and a synchronous `setState` in an effect;
  the fixes are a ref updated in an effect, and setting "loading" only from the retry button (the
  first load starts in that state).

**Questions to revisit.**

- Per-account lockout on top of the per-visitor limit (a guesser spread over many networks is
  limited only by bcrypt's cost today).
- Whether staff want the lists to refresh on their own during service; today they load on arrival,
  on Refresh, and after a refused change.

**Fix round 1 (the review).**

- **A busy button with nothing said is a dead end.** The sign-in form waited on a callback that
  never failed: when the session check after a right password found no session, React kept the same
  form mounted with `sending` still true. The callback now answers with the problem, and the form
  shows it and frees itself. Every path out of a "busy" state must clear it.
- **A button that removes itself takes focus with it.** After Seat, the button unmounts and focus
  falls to the page. The row now remembers the status it had when the 204 came, and once the row
  shows the new one, focus goes to the next action or the row's header (`tabIndex={-1}`); the change
  is said through the polite toast region (WCAG 2.4.3 focus order, 4.1.3 status messages).
- **Pin the property, not a symptom.** bcryptjs answers false at once for a hash that is not 60
  characters, so a shortened dummy hash would make unknown emails fast again while `getRounds` and
  the call count stayed green. The test now pins the full hash shape.
- **Every POST the same way.** Logout skipped the JSON requirement; it now reads the body like the
  rest, so a plain cross-site form cannot sign anyone out even where Origin is missing.
- **404 means "not here", whatever was sent.** Capping the id's length in the schema turned a long
  id into a 400; the schema now takes any value and the function answers 404 for anything that is
  not a UUID string.

## 2026-12-02: The staff demo and the nightly job (Task 16)

**Decisions and why.**

- **Two locks between the demo and the real records.** A demo session's queries name the `demo`
  tables (a fixed map from the dataset, never a rewritten string) and run as `umbrista_demo`, which
  has no privilege on any real table. Either alone would keep a demo session off real rows; both
  together mean a bug in one is still caught by the other. A real session is held the same way the
  other round: `public` tables, and a role with nothing in `demo`.
- **A real id from the demo is "not here".** The demo's update looks the id up in `demo.*` only, so
  a real record's id is simply missing there: the same 404 body as any unknown id, and no hint that
  it exists elsewhere (Review Focus 5).
- **The job without the owner.** The nightly job re-seeds as the demo role (delete and insert in
  `demo`) and deletes as the app role (it already held those deletes). Giving a deployed function
  the owner's connection string would make any bug in it able to drop tables. Migration 0006 then
  narrowed the demo role to the status columns, as 0005 did for the app role (review M7).
- **Fail closed on the secret.** Without `CRON_SECRET` the job answers 401 to everyone. A missing
  setting must never turn into an open endpoint that anyone can call to delete data.
- **Two independent halves.** The re-seed and the deletes run one after the other, each in its own
  try; a demo that cannot be reached does not stop the deletes the privacy notice promises. Either
  failing answers 500, so Vercel's cron log shows the failed run.
- **A seed that looks invented.** Phone numbers in 555-01xx (set aside for fiction), addresses on
  example.com (reserved for examples), codes all starting `UMB-DEM`. Each record is written as the
  real forms would send it, and the tests parse them with the same schemas, so the demo can never
  hold something the real site would refuse.
- **Re-seed when it drifts.** The spec asks for the demo to reset nightly "and when it drifts".
  Starting a demo checks one marker row (tonight's first reservation); if it is not there for
  tonight, the demo is re-seeded first. A current demo is left alone, so one reviewer's changes are
  not wiped by the next reviewer's start.

**Concepts.**

- **Vercel crons run in UTC.** Lisbon is UTC+0 in winter and UTC+1 in summer, so 04:30 UTC is 04:30
  or 05:30 café time: after the 03:00 close in both. On the Hobby plan a daily cron may fire any
  minute within its hour.
- **A transaction needs one connection.** `begin` and `commit` sent through a pool can land on two
  different connections. The seed takes one client from the pool and returns it afterwards.
- **`pg_advisory_xact_lock`** serialises two seeds: the second waits until the first commits, then
  (under READ COMMITTED, each statement sees what was committed before it began) deletes what the
  first wrote and writes its own, instead of colliding on the unique codes.
- **`unnest` for bulk inserts**: one statement with one array per column inserts many rows with
  parameters only, no string-built `VALUES` lists.
- **Constant-time comparison of a secret**: hash both sides first, then `timingSafeEqual`, so the
  time taken depends neither on where the strings differ nor on their lengths.

**Security lessons.**

- A cron endpoint is a public URL. Only the secret makes it the cron's; anything less (a user agent,
  a header Vercel sets) can be sent by anyone.
- The job's log is counts only: "deleted 3 reservations", never which ones.

**Debugging lessons.**

- The database tests failed on CI with `reservations_code_check`: hand-written test codes such as
  `UMB-REAL22` and `UMB-GONE22` used L and O, which the code alphabet leaves out on purpose. Test data
  must pass the same checks as real data; the seed's own codes were checked by a unit test, the test
  fixtures were not.

**Questions to revisit.**

- Whether the demo should seed one or two records already seated or ready, so a reviewer sees every
  status without pressing anything.
- Vercel's Hobby crons are not guaranteed to the minute and are not retried; the demo's drift
  check covers a missed re-seed, but a missed delete waits a day. Worth an alert at launch if the
  cron log shows a failure.

## 2026-12-02: Preparing the deploy: headers, CSP and ES modules (Task 17, code parts)

**Decisions and why.**

- **Code now, accounts later.** The owner chose to do Task 17's code parts before any account
  exists. Everything a deploy needs from the repository is done and checked in CI; the steps that
  need Neon, Vercel or a secret are written out for the owner in `docs/RUNBOOK.md`.
- **Prove the ES module runtime without Vercel.** `vercel build` would need an account. Instead,
  `tsc -b` checks `api/`, `server/` and `shared/` with NodeNext resolution (its own project,
  `tsconfig.functions.json`), and `npm run check:functions` compiles that code and imports every
  function with Node's own loader, which is what Vercel's Node runtime does with an ES module
  package. A missing `.js` is a type error first and an `ERR_MODULE_NOT_FOUND` second.
- **Remove the inline script, do not hash it.** The script added the hero poster's preload on `/`
  only, because `index.html` serves every route. The build now writes two pages: `index.html`
  (served at `/`, with the preload as a plain `<link>`) and `spa.html` (every other route, through
  `vercel.json`'s rewrite). Same behaviour, and the CSP stays the plan's exact string, with no hash
  to recompute on every change.
- **One source of truth for the headers.** `scripts/serve-with-headers.mjs` parses `vercel.json`
  rather than repeating its values, and both test servers use it, so the e2e tests and Lighthouse
  run under the deployed CSP. The tests themselves write the CSP out in full, so a change to
  `vercel.json` fails them instead of passing silently.

**Concepts.**

- **Node's ES module resolution is exact.** In an ES module, `import './db'` looks for a file named
  `db` and nothing else; only bundlers (Vite) and CommonJS guess extensions. TypeScript writes the
  import as `./db.js` because that is the file that will exist after compiling.
- **`moduleResolution: "nodenext"` against `"bundler"`.** The same file can be checked two ways in
  two projects: the front end resolves `shared/` as Vite does, the functions as Node does.
- **Vercel checks the filesystem before rewrites.** `/` finds `index.html`, so it never reaches the
  rewrite; every path that is not a file (and not under `/api/`) goes to `spa.html`.
- **A caught `new Function` still counts.** zod 4 tries `new Function("")` to learn whether it may
  compile parsers. Under a CSP without `'unsafe-eval'` the try throws and zod falls back, but the
  browser has already reported a violation. `z.config({ jitless: true })`, set before any schema is
  built, skips both the try and the compiling.

**Security lessons.**

- A CSP is only as good as the test that runs under it. Serving the build with `vite preview` in CI
  would have hidden the zod violation until the first deploy.
- The headers apply to the functions' replies too; `no-store` on `/api/` keeps a proxy from caching
  a staff list or an error page.

**Debugging lessons.**

- The first CI run under the CSP failed on `/reserve`, `/order`, `/join` and `/staff` with
  `script-src blocked eval` in the forms' chunk: zod's probe, from the one chunk every form shares.
- A test that read `shared/booking.ts`'s imports as text expected `from './hours'`; changing imports
  across the codebase means looking for tests that read source.

**Questions to revisit.**

- Media under `/media/` and `/sequences/` was first cached as immutable, but its file names carry no
  content hash. The review changed it to a day with a week's stale-while-revalidate; content-hashed
  media names would let it go back to a year.
- Previews and production share one Neon database at launch. A Neon branch for previews would keep
  test bookings out of the real tables.

**Review fix round 1 (same day).**

- **A rewrite must not answer for assets.** Header rules match the request path, not the file
  served, so a missing `/assets/Menu-old.js` rewritten to `spa.html` came back as 200 HTML marked
  immutable for a year. After an Instant Rollback the old page asks for that chunk again and the
  browser serves the stored HTML. The rewrite now leaves `/assets/`, `/media/` and `/sequences/`
  alone, so a miss there is a 404.
- **Clearing the clipboard is not clearing its history.** `Set-Clipboard` replaces the current item
  only; Windows 11's clipboard history (Win+V) and cloud sync keep the rest. The runbook now clears
  the history and checks sync is off, and sets role passwords with `psql`'s `\password`, which
  sends a SCRAM hash and leaves nothing in a query history.
- **A runbook is code too.** One step dropped a password that a later step needed; reading the
  steps in order, as the owner will, found it.

## 2026-12-07: The pre-deploy audits and their fixes (Task 18)

**Decisions.** A security read-through of the functions and a local pass (headers, console, 320 px,
200 % zoom, keyboard) found one Medium and eleven Low issues. The Medium was a notice that was
about to become untrue: the privacy page still said nothing was stored "until" the forms were live,
and the first preview deploy shares production's database and stores real bookings. So the notice
is present tense now, and gate (c) is done a deploy early rather than at it. The Lows are listed in
`docs/PROJECT-STATE.md` with the audit's fixes; none is a launch blocker.

**Concepts and lessons.**

- A promise has to be true on the day it is read. Retention said "deleted after 24 hours", but the
  job runs once a night, so a row could live nearly 48 hours. The notice now says what the code
  does, rather than the code being bent to the notice.
- A header you trust (`x-real-ip`) is a claim about the network in front of you. Tests that set it
  on purpose cannot prove the edge overwrites it; only a check on the real preview can, so the
  runbook now has one.
- Deleting an account is a revocation tool: `sessions.staff_id` cascades, so removing a member
  ends their sessions. That is why there is no reset script yet.

**Questions to revisit.** Whether the nightly job should delete rate-limit and repeat-protection
rows after an hour rather than 24 (L6's other fix), which would shorten what the notice has to say.

## 2026-12-08: Hardening before launch (Task 18b)

**Decisions.** The audit's Lows were cheapest to fix before the first deploy, with no real sessions
or data yet: renaming the cookie signs nobody out who matters. Six were fixed in code, one commit
each (L10, L2, L7, L3, L5, L8), and two in the runbook (the Attack Challenge Mode note for L9; Git
Fork Protection and a production-only `CRON_SECRET` for L11). A /48 second-level limit and a Neon
branch for previews stay parked. The role check (L5) wraps the pool's `connect`, because pg runs
`Pool.query` through it too, so every handler passes the check without changing `pool(kind)`'s
signature; `pool.on('connect')` could not have failed a query.

**Concepts and lessons.**

- A cookie prefix is a rule the browser enforces: `__Host-` is refused unless it is `Secure`, has
  `Path=/` and no `Domain`, so a sibling subdomain cannot plant one.
- Two locks are better than one that happens to hold: the forms were safe from cross-site POSTs only
  because of the JSON content type and missing CORS headers; `sameOrigin` now says it outright.
- A limit per account complements a limit per network: many addresses multiply the second, not the
  first. Keying it by an HMAC with a prefix keeps the email out of the table and apart from the
  visitor keys, and counting unknown addresses too means the 429 reveals nothing.
- Fetch one more row than you show, and you know whether you cut something off without a count.

**Questions to revisit.** Paging or a per-night filter for the staff lists, and a cap on
reservations per café night.

## 2026-12-11: Neon and Vercel set up (Task 17's owner steps)

**Decisions.** Neon in Singapore, on Postgres 17 to match development and CI (a first project on
18 was deleted and recreated). Vercel's functions run in Singapore too (`sin1`), next to the
database, instead of the default Washington, D.C. Node is pinned to `24.x` in `engines` (parked
item M5), because a range there overrides the project's own Node setting. The first deploy waits
for a preview of `develop`; `main` has only the governance files until the release.

**Concepts and lessons.**

- A managed database is not a plain server. Neon refuses a ready-made SCRAM hash ("Neon only
  supports being given plaintext passwords"): it takes the plain password over TLS and hashes it
  itself, so `psql`'s `\password`, which the runbook prescribed, could never have worked there.
  The runbook now uses `ALTER ROLE` from a variable, which keeps the password off the screen and
  out of any history, and checks each pooled string by signing in with it.
- Defaults are decisions made by someone else: the import guessed the "Other" preset, Node 26 and
  Washington, D.C.; each needed changing and checking after a reload.
- An interactive hidden prompt is fragile when someone else drives the terminal: pasting into it
  shows nothing, so a mistyped paste only surfaces as "passwords don't match". A step that needs no
  hidden input is easier to get right.

**Questions to revisit.** Whether to move the preview builds to a Neon branch (parked L11).

## 2026-12-11: The launch audits on the preview (Task 18)

- **What ran.** On the `develop` preview: a console sweep of every route, structural accessibility
  checks per page (headings, names, labels, ids, landmarks), 320 px and 200% zoom, keyboard focus,
  the menu, form errors, contrast, the motion tokens and the reduced-motion rule, and live probes of
  the functions' validation and error messages. Nothing at Medium or above.
- **Two false alarms worth remembering.** A chapter that looked blank was the screenshot catching a
  cross-fade after an instant scroll jump, and the demo endpoint answering 204 to a nonsense status
  was correct: its POST starts a demo session and ignores the body. Look at the code or wait for
  the page to settle before calling a bug.
- **What a script cannot do.** It reads the accessibility tree but does not hear a screen reader,
  and it cannot judge composition: the phone landing's empty band is a design question for the
  owner, not a defect to fix quietly.

## 2026-12-11: Preparing the v1.0.0 release (Task 19)

- **Screenshots from a protected preview.** Vercel's preview sits behind its own sign-in, which a
  separate screenshot browser does not have. The same code built locally and served with
  `vercel.json`'s headers (`scripts/serve-with-headers.mjs`) gives the same pages; the day look
  came from starting the page with its clock moved to 13:00, since the site follows the visitor's
  dusk. What needs the database (the staff demo) waits for production.
- **Lazy pages need a plan for deploys.** Every route but `/` is its own chunk with a hashed name.
  On the Hobby plan there is no skew protection, so a tab opened before a deploy asks for a chunk
  that no longer exists, the import fails, and with no error boundary React unmounts the whole
  app. Two small pieces fix it: reload once on Vite's `vite:preloadError` (with a guard in
  `sessionStorage` so a truly missing chunk cannot loop), and an error boundary around the routes,
  reset when the path changes, so a failure costs one page, not the site. Lint steered the reset
  away from `setState` in `componentDidUpdate` to `getDerivedStateFromProps`.
- **A flaky test was a wrong test.** The hero film test asserted "no video yet" right after load,
  but the film mounts at the browser's first idle moment, not on intent; the assertion only won the
  race on a slow runner. Reading the code under test settled it.

## 2026-12-11: Launch (v1.0.0 on production)

- **The release is a pull request like any other**, from `develop` into `main`, but merged only on
  the owner's word: it is the one merge that publishes. It was merged with the head commit pinned
  (`--match-head-commit`), so what deployed is exactly what CI had tested.
- **Production checks reuse the preview's runbook**, plus what only production has: the production
  environment variables (a real sign-up proves `DATABASE_URL`, the staff demo proves
  `DEMO_DATABASE_URL`) and Lighthouse on the real host.
- **PageSpeed's keyless API has a shared daily quota** that was already spent, so the web page at
  pagespeed.web.dev did the same run. Its SEO audit found what the local budget never could: an
  app that answers every path with its own HTML also answers `/robots.txt` with HTML, which
  Lighthouse reads as an invalid robots file. A static `robots.txt` in `public/` fixes it, since
  real files are served before the app's fallback.

