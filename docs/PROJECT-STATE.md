# Project state

The resume-here snapshot. Read [`WAYS-OF-WORKING.md`](WAYS-OF-WORKING.md) first.

Last updated: 2026-12-20 (v1.8.0 is live and tagged; one nightly run is left).

## 1. Current stage

**Scroll-played product sequences** (plan `docs/plans/2026-12-02-scroll-video-products.md`, spec
`docs/specs/2026-12-01-scroll-video-products-design.md`), between Tasks 14 and 15: S1 (the frames),
S2 (the `FrameSequence` player), S3 (the landing, pull request #23), S4 (the menu, #24) and S5
(Brew's cup, #25) and S6 (removing the 3D, #26) are merged into `develop`; the site has no
three.js left. Tasks 0 to 16 are merged into `develop`
(Task 14, the forms, is pull request #19; Task 15, Staff, is #27, archived as
`merged/task-15-staff`; Task 16, the staff demo and the nightly job, is #28, archived as
`merged/task-16-staff-demo`). **Task 17's code parts, the deploy preparation**, are merged
(pull request #29); its account and deploy steps are the owner's ([`RUNBOOK.md`](RUNBOOK.md)).
**Task 18's pre-deploy parts** are merged: the audit fixes (#30, the privacy notice made true,
gate (c)) and the pre-launch hardening (#31, Task 18b, below). Task 18's preview-only checks wait
for the owner's first preview deploy. Both `main` and `develop` are protected. The owner
approved a photoreal direction (ADR 0002), and on 2026-11-27 decided the landing's order and hero
(section 2).

**Task 18b, pre-launch hardening** (2026-12-08): the security audit's code-level Low findings (L2,
L3, L5, L7, L8, L10) and the runbook parts of L9 and L11 are fixed and merged (pull request #31,
archived as `merged/task/18b-hardening`), one commit per finding, plus two test follow-ups and a
review fix round. The remaining parts of L9 and L11 are parked (section 4).

**v1.0.0 is live** (2026-12-11): the owner merged the release pull request (#41, `develop` into
`main`, merge commit `805bbb8`), and Vercel deployed it to `umbrista.vercel.app`. Checked on
production the same evening: every route answers 200 and `/api/staff/me` 401 when signed out; the
eight security headers, the exact CSP and HSTS are sent; a missing asset or photograph is a 404, a
wrong method a 405, and the nightly job without its secret a 401; the console is clean (the
signed-out 401 on `/staff` is expected); the staff demo loads, seats a table and leaves cleanly;
and a sign-up to the list (`production-check@example.com`) is accepted. PageSpeed Insights, on
its mobile profile: `/` 100, 100, 100, 97 (performance, accessibility, best practices, SEO);
`/menu` 100, 100, 100, 92; `/visit` 100, 100, 100, 91; `/brew` 99, 100, 100, 92. Largest
contentful paint 1.1 to 1.7 s, layout shift 0. Every SEO point lost is one finding: there is no
`robots.txt`, so the app's HTML answers at `/robots.txt` (section 4).

**Task 19, the v1.0.0 release preparation** (2026-12-11): the README (status, screenshots in
`docs/images/`, brand, architecture, tests) and the changelog's `[1.0.0] - 2026-12-11` section are
written. The screenshots come from a local build served with `vercel.json`'s headers (the preview
is behind Vercel's sign-in); the staff demo's shot needs the database, so it is taken from
production after the release. A final review of all of `develop` against `main` found no Critical
or High finding and one Medium, fixed: a page chunk gone after a deploy or a rollback blanked the
whole site, so `src/app/reloadOnStaleChunk.ts` now reloads once on `vite:preloadError` (guarded
against a loop) and `src/app/RouteErrorBoundary.tsx` keeps the navigation and footer and offers a
reload. Its Lows are parked in section 4, except the changelog's stale cache line, which is fixed.

**Task 18's preview audits** (2026-12-11), on the `develop` preview in a browser, with nothing at
Medium or above found:

- **Console and CSP**: every route (`/`, `/menu`, `/brew`, `/story`, `/visit`, `/journal` and a
  post, `/reserve`, `/order`, `/join`, `/privacy`, `/staff`, an unknown path) loads with no error
  but Vercel's own preview toolbar, refused by the CSP (`vercel.live`, previews only).
- **Accessibility**: on every route one `h1`, no skipped heading level, `lang="en"`, the
  landmarks, no image without `alt`, no unnamed button or link, no unlabelled field, no
  duplicate id. No sideways scroll at 320 px or at 200% zoom (640 px). A 2 px amber focus ring
  on every stop; the skip link moves focus to `main`; the menu is a disclosure (`aria-expanded`,
  Escape closes it and returns focus). The lowest text contrast sampled is 7.17:1. Targets are at
  least 24 px (the brew choices' labels, 25 px). The landing's moving title is read once (its
  letters are `aria-hidden`). A form sent empty moves focus to the first wrong field, and every
  wrong field has `aria-invalid` and its message in `aria-describedby`.
- **Motion**: interface feedback 160 to 240 ms on an ease-out curve, chapters 600 ms, scene
  cross-fades 1.2 s; with reduced motion every animation and transition is 1 ms, except the
  chapters' plain 600 ms fade.
- **Security, live**: unreadable JSON, a wrong content type or a missing idempotency key is 400
  with one plain message; a 200 KB body is 413; an unknown field and markup in an email are 422,
  only the email flagged; the staff list, a staff change and the nightly job without the secret
  are 401; a wrong staff password is 401 with the same message whether or not the email exists;
  the session cookie is not readable by script (`__Host-`, HttpOnly, Secure, SameSite=Lax).
- **Low, parked** (section 4): on a phone held upright the cup fills the top quarter and the
  copy sits near the bottom, with an empty band between (kept as it is: the owner's decision,
  2026-12-11); while
  the copy of one chapter scrolls away it passes over the cup for a moment; after a jump of more
  than a screen on a cold load a chapter can show only the background until its frames arrive; an
  unknown path answers HTTP 200 with the "Not found" page (the single-page app's rewrite), with no
  `noindex`.
- **Not run here**: Lighthouse, which is not run on this machine; CI's Lighthouse budget passes
  on every pull request, and production gets its Lighthouse run in Task 19.

**Task 17's owner steps, in progress** (2026-12-11), following [`RUNBOOK.md`](RUNBOOK.md):

- Neon: project `Umbrista` on the free plan, Postgres 17, AWS Singapore (`ap-southeast-1`), branch
  `production`, database `neondb`. Migrations 0001 to 0006 applied as the owner role. The
  passwords of `umbrista_app` and `umbrista_demo` are set (with `ALTER ROLE`: Neon refuses
  `\password`'s ready-made hashes; the runbook now says so), and each pooled string was checked to
  sign in as its role.
- Vercel: project `umbrista` on the Hobby plan, from `rehrabbi/umbrista`; Vite preset, `npm run
  build`, `dist`, Node 24.x; production branch `main` (`https://umbrista.vercel.app`); Git Fork
  Protection and Build Logs and Source Protection on; function region Singapore (`sin1`) only. The
  four variables are saved as Secrets: `DATABASE_URL`, `DEMO_DATABASE_URL` and `RATE_LIMIT_SECRET`
  for Production and Preview, `CRON_SECRET` for Production only.
- The owner's staff account exists (one row in `staff`), and the demo is seeded (10 reservations,
  6 orders, 5 sign-ups). `DEMO_DATABASE_URL` is emptied in `.env` again.
- The first previews (of `docs/runbook-neon-setup`, then of `develop`) pass all eight checks in
  [`RUNBOOK.md`](RUNBOOK.md) section 4: the headers and the exact CSP; `/api/staff/me` answers 401
  (gate (a) signed off); the methods; 404s for missing files; no CSP refusals but Vercel's own
  preview toolbar (`vercel.live`, previews only); the three forms; the staff demo; the owner's
  real sign-in, seating a test booking (gate (f)); and the rate limit, which held against six
  spoofed `x-real-ip` values (four 201s, then 429s). One finding, fixed: Vercel sends the header
  rules on a 404 too, so `/assets/`' year-long cache now lasts a day. The test rows (name
  "Preview Check" or "Limit Check", phones 555-0198 and 555-0199) are left for the nightly job.
- Not done: one confirmed cron run, after the first night in production. The import's first
  production build failed, as expected: `main` holds only the governance files until the
  release.

## 2. Locked decisions

From design section 4 (decided by the owner):

- Invent the brand from scratch: a **night coffee bar that opens at dusk**, in a fictional city.
  Name: **Umbrista**.
- Mood: cinematic and moody. Scope: the full café site.
- Four 3D moments: living background, scroll journey, hero cup, brew-your-own, on a **photoreal**
  base: generated stills, loops and a 3D cup under live WebGL effects ([ADR 0002](adr/0002-photoreal-media.md)).
- A **3D menu** (owner, 2026-11-26): a 3D counter plus a scroll-through bar, every drink its own
  generated model (plan Task 9b, each on the owner's go); the landing cup transforms on scroll.
- **Superseded by the product sequences** (owner decision 2026-12-01, the scroll-played sequences
  spec): the two decisions above are delivered as generated product films played frame by frame
  by scroll and drag on a 2D canvas, not as live 3D. S3 to S5 replaced each place; S6 removes
  three.js, the 3D code and the models. The photoreal base stands.
- Visitor actions: reserve a table, order ahead for pickup, join the list, just explore. Forms save
  to a real, free backend.
- Repository: public, `rehrabbi/umbrista`, MIT licence. Hosting: Vercel. Database: Neon Postgres,
  free plan, the owner's personal account.
- The scene follows the visitor's own local time (device clock, no location prompt), with a
  "See it at night" switch.
- Data requests go through a GitHub issue; no email is published.
- A staff view for the owner's staff accounts and for demo users, who never see real data.
- No deadline: build the whole site, then launch once as v1.0.0.
- **The landing** (owner decisions, 2026-11-27): the hero is the craft, full screen (the crema and
  its steam film edge to edge, the promise, the opening time and the actions low and left over a
  scrim; its poster is the page's one priority image and LCP); the chapters then run the cup under
  the lamp (the 3D cup, transforming), dusk on the street (the living background, the lamps coming
  on), the window, the last cup. Every chapter's photograph or film is full-bleed, never a boxed or
  rounded card. The 3D starts later: on the visitor's first intent, or after five quiet seconds once
  the page has loaded. The Lighthouse budget stays green.
- **The landing's chapters 2 to 5** (plan decision in Task S3, 2026-12-02; the owner may override):
  the street-at-dusk living background and the window photograph leave the landing. The hero
  sequence on its navy stage is the whole of chapters 2 to 5, pinned, with the chapter headlines
  over a left scrim; the journey maps onto it linearly (the cup chapter's start is frame 0, the
  last cup's end the last frame). The street and window photographs stay on Visit and Story.
  The stage is night-dark in both themes, on the frames' own navy (`#0d1428`), with light text;
  on a landscape screen the cup stands right of centre and the copy keeps to a left column; on a
  portrait screen the film shows full width at 16:9 with its top and bottom faded (ruling 3 as
  amended in S3's fix round 1).
- **Chapters 3 and 4's words** (owner, 2026-12-02): `dusk` is now "The pour" ("The milk goes in from
  high, and blooms up through the crema."), `window` is "The rosetta" ("One pour, one leaf at a
  time, for whoever is still here at two.", note "Drawn by hand in a single pour, and nobody asking
  you to leave."). The chapter ids stay.
- Workflow as in section 3 of [`WAYS-OF-WORKING.md`](WAYS-OF-WORKING.md).

Stack (design section 5, [ADR 0001](adr/0001-stack-and-3d-approach.md)): Vite, React, TypeScript,
React Router; GSAP ScrollTrigger, Lenis and Motion; Vercel functions with Neon Postgres; Vitest,
Testing Library and Playwright. Three.js with React Three Fiber, drei and custom GLSL was the
original choice for the 3D; it is removed in S6, and the products are frame sequences on a 2D
canvas (`src/sequence/`).

## 3. What is built

- The design: `docs/specs/2026-11-26-umbrista-design.md`.
- The plan: `docs/plans/2026-11-26-umbrista.md`.
- Governance: README, CHANGELOG, CONTRIBUTING, SECURITY, CODE_OF_CONDUCT, LICENSE, this file,
  the learning log, ADR 0001, GitHub issue and pull request templates, CODEOWNERS.

- Task 1, merged into `develop` (pull request #1): the Vite, React 19 and TypeScript app (a single
  page with a `main` landmark), Vitest with jsdom and Testing Library (test helpers `setMatchMedia`
  and `setWebGL` in `src/test/setup.ts`), a Playwright smoke test, oxlint, and the GitHub Actions
  workflows `ci.yml` (Lint and types, Unit tests, Build, End-to-end) and `security.yml` (CodeQL,
  npm audit, gitleaks), with every action pinned by commit SHA.
- The GitHub repository `rehrabbi/umbrista`: public, merge commits only, secret scanning with push
  protection, private vulnerability reporting, Dependabot security updates, and the labels
  `type: fix`, `type: feat` and `type: data-request`.
- Branch protection on `main` and `develop`: pull requests required, the seven checks above
  required and up to date, conversations resolved, administrators included, no force pushes or
  deletions.

- Task 2, the brand board (`docs/brand/board.html`, options in `docs/brand/explorations/`), approved
  by the owner: Logo A "Long shadow", Palette 1 "Sodium", Type 1 "Signage", the city of Calvessa,
  prices in crowns. The values are in `docs/brand.md`.

- Task 3, merged into `develop`: the design tokens
  (`src/styles/tokens.css`, night on `:root`, day under `[data-time="day"]`), `base.css`, self-hosted
  fonts (`src/styles/fonts.ts`), `src/brand/geometry.ts` and the `Logo` component (mark, wordmark,
  lockup; the wordmark is outlined by `npm run wordmark`), every icon and the link preview image from
  `npm run icons`, the web manifest, the favicon and social metadata in `index.html`, and the final
  logo files in `docs/brand/`. Tests: `tokens.test.ts` (hex values and contrast), `Logo.test.tsx`,
  `brand-assets.test.ts`.

- Task 4, merged into `develop` (pull request #5): the interface kit in `src/ui/`
  (`Button`, `Field`, toasts through `toast(message, {kind})` in `toast-store.ts` with the `Toaster`
  live regions, `HonestyNote`, `SkipLink`, `Nav`, `Footer`, `PageHeading`), the router (React Router,
  declarative `Routes`) in `src/app/routes.tsx` with every page except the landing page loaded lazily,
  `useRouteFocus` (focus moves to the new page's `h1` after in-app navigation, never on first load;
  titles come from `src/app/titles.ts`), `useSmoothScroll` (Lenis, never constructed under reduced
  motion), a stub for every page in `src/pages/`, and the not-found page. `BrowserRouter` is in
  `main.tsx`; tests wrap `App` in a `MemoryRouter`. The end-to-end smoke test now visits every route.

- Task 5, merged into `develop` (pull request #6): the two clocks. `shared/hours.ts` is
  pure and has no imports (the server reuses it): `CAFE`, `sunset` (NOAA solar position, null only
  for polar day or night), `cafeNight`, `openingWindow` and `isOpen`, all in café time through `Intl`.
  `src/time/useNight.ts` is the scene's clock: the visitor's dusk estimated from the time zone (no
  location prompt); night runs from that dusk until 06:00 local. The "See it at night" override lives
  in memory in `src/time/night-store.ts`. `TimeOfDay`, mounted in `App`, sets `data-time` on `<html>`.
  `NightSwitch` is in the navigation; `OpeningTime` is on the landing and Visit pages.

- Look development (not code; ADR 0002): six generated assets approved and listed in
  `docs/brand.md`: the Calvessa street at dusk, the rain window, the crema macro, its 1080p steam loop,
  the studio cup still and the cup's 3D model. The design and the plan are amended for the photoreal
  direction. The masters were kept in Higgsfield, with the owner's local copies in the git-ignored
  `.superpowers/lookdev/`, and Task 6 commits the web derivatives. **Higgsfield ended
  (2026-12-11):** the owner cancelled the subscription, so nothing more can be generated, and the
  only copies of the masters are the owner's local ones (`media-src/` and `.superpowers/lookdev/`,
  both git-ignored). Back them up off this PC; they cannot be made again. Every asset the site uses
  is already committed (`public/media/`, `public/sequences/`).

- Task 6, merged into `develop` (pull request #8): the media and 3D foundation.
  `npm run media` (`scripts/media.mjs`, ffmpeg only) builds `public/media/` (AVIF and WebP stills at
  640, 1280, 1920 and 2560 px; the steam loop as VP9 WebM and H.264 MP4 at 1920 and 1280 px; its
  poster) and writes `src/media/manifest.ts`; the masters live in the git-ignored `media-src/`.
  `Picture` and `VideoLoop` read the manifest. `src/scene/`: `SceneHost` (still first, lazy R3F
  canvas after first paint, falls back to the still without WebGL or on `webglcontextlost`),
  `quality.ts` (`tierFrom`, `quality`, `measureFrameTime`; dpr caps 2, 1.5 and 1 by tier) and
  `useSceneActive` (frame loop on demand while hidden, off screen or under reduced motion). The
  landing page is now a lazy route with the street hero (empty scene) and a decorative steam loop.
  The unit-test helper `src/test/intersection.ts` fakes IntersectionObserver.

- Task 7, merged into `develop` (pull request #10): the living background on the landing hero. `src/scene/background/`: `uniforms.ts` (pure and tested:
  pointer easing, night stepping over `--dur-scene`, tier to layer config, `coverUv` for the
  `object-fit: cover` crop, parallax, scroll progress, width picking), `rain-glass.frag.glsl` (drops,
  runnels and beads that refract the photo, light mist between them), `glow.frag.glsl` (the sodium
  lamp and the dusk-to-night grade), and `LivingBackground` (one full-screen quad; the texture is an
  ImageBitmap copy of the still's own `<img>`, so there is no second download, in sRGB with tone
  mapping off; textures are cached for the page and only disposed on unmount, so remounts never
  suspend again; a still frame under reduced motion). Tiers: low has no rain, mid one drop size and a one-tap mist, high two sizes and a
  four-tap mist. `SceneHost` now shares its tier through `useSceneQuality` (`scene-quality.ts`). The
  canvas carries `data-backdrop="ready"` and `data-tier` once drawn. `SceneHost` keeps the still and
  mounts no canvas on a software renderer (`failIfMajorPerformanceCaveat`, plus
  `isSoftwareRenderer` in `quality.ts` on the unmasked renderer name). Test-only window flags, set by
  Playwright through `e2e/software-gl.ts`: `umbristaTestAllowSoftwareGL`, `umbristaTestTier` and
  `umbristaTestIntensity`; CI's SwiftShader needs the first for every canvas test. End-to-end tests:
  `e2e/living-background.spec.ts`.

- Task 8, merged into `develop` (pull request #11): the scroll journey's machinery. `chapters.ts`
  (`CHAPTERS`, `chapterAt`, the lamps' rise), the journey progress store (`progress.ts`), the
  living background's `uLamp` (the lamps coming on, a chapter's progress, never a clock; `uNight`
  stays the visitor's clock), the CSS-sticky pin with ScrollTrigger reading progress, `KineticTitle`,
  one Lenis on GSAP's ticker on one clock (`src/scroll/`), preloaded first-screen fonts, and the
  Lighthouse budget in CI ("Lighthouse budget": performance at least 0.9, LCP at most 2.5 s, CLS at
  most 0.05, median of five runs, mobile preset, `/`; CI has no GPU, so it measures the page without
  its canvas).

- Task 9, merged into `develop` (pull request #12): the landing complete and the hero cup.
  - **The order** (owner decision 2026-11-27): `CHAPTERS` is craft, cup, dusk, window, last cup.
    Journey progress counts chapters; a chapter is halfway when its middle is at the middle of the
    screen. `orbitAt` is the cup's camera path; `lampsAt` the street's lamps.
  - **The hero** (`src/pages/Landing.tsx`): the steam loop's poster through `Picture` (priority),
    the film over it on the first intent (`VideoLoop` with `poster={false}`, faded in when it
    plays), the h1 "Umbrista" plus the promise rising letter by letter in CSS (`KineticTitle rise`,
    25 ms apart over `--dur-chapter`), the lede, `OpeningTime`, "Reserve a table" and "See the menu".
  - **The cup's stage** (`src/pages/landing/CupStage.tsx`): sticky across chapters 2 to 5, over them,
    the cup on the right on a wide screen and above the copy on a phone. A `SceneHost` with the cup's
    still (`swap`: the still steps aside once the live cup has faded in), `near` and `deferStill`,
    and the drag surface. `journeyScroll.ts` (lazy, with GSAP) has one ScrollTrigger per chapter
    and writes the journey progress and `--lamp`. Under reduced motion, or if it cannot load, each
    chapter is a still (an IntersectionObserver sets the chapter's midpoint).
  - **The cup** (`src/scene/cup/`): `useCupModel` (the compressed glTF through drei's `useGLTF`
    with three's bundled meshopt decoder; it measures the rim, the coffee's height, the wall, the
    seat and the handle), `HeroCup` (a sodium spot key with a shadow, a cool fill and rim, a room
    built in code for reflections, the night grade stepped from `useNight`; programs compile in the
    background and textures go up one a frame before the first draw), `liquidSurface` (the coffee's
    disc with a meniscus, and its physical material showing the three photographed surfaces
    (crema, milk bloom, rosetta; owner decision 2026-11-27), cross-faded, graded, aged live for the
    last cup, lit by the scene and rippled by a splash), `liquidLook` (the coffee for a progress), `physics` (tilt,
    spin, slosh), `CupControls` (buttons, arrow keys, the drag surface), `cupInput` (page to
    scene).
  - **The foot gap** is closed in the scene by a seat disc (see `docs/brand.md`).
  - **Start the 3D later** (`src/scene/gate.ts`): no WebGL context, no GSAP, no hero film and no
    picture below the first screen until the first intent or five quiet seconds after load; each canvas fades in over its still once its scene has drawn
    (`useSceneReady`).
  - **The hero's poster is preloaded** from the HTML on `/` only, by a small head script that
    `vite.config.ts` adds at build (srcset and sizes are the picture's own, from `src/media/srcset.ts`).
  - **Scripts:** `npm run models` (list-driven, `scripts/models.mjs`), `npm run cup-still`
    (`scripts/cup-still/`), and `npm run media` keeps a still's transparency.

- Task 9b, merged into `develop` (pull request #13): the eight menu drinks as web 3D models (Drink 1, Last Tram,
  reuses the cup). `npm run models` builds each twice from its master in `media-src/drinks/`:
  `public/models/drinks/<id>.glb` for the bar (at most 1.5 MB; textures at 2048 px for Fog Line,
  1024 for the rest) and `<id>-lite.glb` for the counter (at most 400 KB; 512 px textures and
  meshopt-simplified geometry). Sizes, triangle counts and sha256 are in `docs/brand.md`. The
  script builds one model at a time on one image thread and takes model names
  (`npm run models -- fog-line lantern`). Night Ferry and Low Tide read frosted: no baked glass.

- Task 10, merged into `develop` (pull request #14): the menu and the order-ahead cart.
  - **Data** (`shared/`, pure, for the server too): `menu.ts` (`MENU`, the nine approved drinks and
    three night snacks, prices in hundredths of a crown; `DRINKS`, the ones with a model, `model`
    `cup` for Last Tram), `money.ts` (`formatPrice` "4.60", `formatTotal` "19.10 crowns") and
    `brew.ts` (the `BrewChoice` type only; Task 11 adds its functions).
  - **The cart** (`src/cart/`): `cartReducer` (`add`, `remove`, `setQty`, `clear`; quantities 1 to
    20; the same item again raises its quantity), kept in `sessionStorage` under `umbrista.cart`
    (`readCart` drops what is malformed and starts empty on anything corrupt or refused).
    `CartProvider` wraps the shell in `App`; `useCart` and `useAddToOrder` (adds and toasts).
  - **The menu** (`src/pages/Menu.tsx`, `src/menu/`): the counter (`MenuCounter`, a listbox over one
    canvas of every drink's light model, `CounterScene`, in CSS pixels so each drink stands over its
    place), the bar (`DrinkStage`, one section per drink; `BarStage`, one sticky canvas over them;
    `BarScene`, the on-screen drink and its neighbours' full models), and the night snacks as cards
    with their photographs (approved by the owner on 2026-11-28). `barProgress.ts` holds what
    changes every frame outside React: the bar's progress (written by `followBar` from the scroll,
    never under reduced motion; it re-measures when anything on the page changes size), the drinks'
    turns, which drinks the bar has drawn (each section hides its still and shows its turn buttons
    only once its own drink has drawn; the buttons' row is held from the first paint), and the
    counter's row. The bar changes which models it loads only after 150 ms on a drink, and a jump
    from the counter scrolls at once, so a flick loads only where it lands. The counter shows the
    drinks' stills from the first paint, the 3D fading in over them. Both scenes look down at 27
    degrees and use the menu's own warmer light (`MENU_LIGHT` in `sceneParts.tsx`; the landing's
    is unchanged). `useDrinkModel(model, 'full' | 'lite')` keeps its own cache apart from drei's (so
    it never frees the landing's cup), loads with three's local meshopt decoder, gives each scene
    its own copy normalised to a unit box, and frees a model eight seconds after nothing draws it,
    or after a load lands that nobody waits for. Last Tram is `cup.glb` in the bar and the light
    `cup-lite.glb` (0.18 MB) on the counter.
  - **Shared pieces**: `SceneHost` can leave its stills to the page (no `still`) and draw only on
    demand (`onDemand`); the night room is `src/scene/nightRoom.ts`; `smoothScroller()` returns the
    running Lenis; `.visually-hidden` is in `base.css`.
  - **Stills**: `npm run media` makes `drink-<id>` and `snack-<id>` (AVIF and WebP, 640 and 1280
    px) from the studio masters; Last Tram uses `cup-still`. Every still encode now decodes and scales on one thread.
  - **Lighthouse**: `lighthouserc.json` measures `/menu` beside `/`.
  - **Replaced in S4**: the 3D bar and counter (`BarStage`, `BarScene`, `CounterScene`,
    `sceneParts.tsx`, `useDrinkModel`) and the menu items' `model` field are gone; see Task S4 below.
    The drink models under `public/models/drinks/` and `npm run models` stay until S6.
  - **No pour** (controller ruling, 2026-11-28): the owner rejected a drawn milk "stick" on the hero
    cup (2026-11-27), so the menu draws no pour either; a drink rising, turning and warming under the
    lamp stands in for "pours or fills". The models are single meshes with the drink baked in.
  - Not done here: a glass material for Night Ferry and Low Tide (left out of this task by the
    controller), and frame times on a GPU (the owner's PC cannot run them; ruling 5).

- Task 11, on `task/11-brew` (pull request #15): Brew-your-own.
  - **Data** (`shared/brew.ts`, pure, for the server too): the options next to `BrewChoice`
    (`BEANS`, `ROASTS`, `METHODS`, `MILKS`, each with a label, a note in the house voice and its
    price), `DEFAULT_BREW` (the house espresso), `brewPrice` (method plus beans plus milk; every
    combination 2.80 to 4.80 crowns; throws a `RangeError` for an option not offered, so the server
    can refuse it), `brewName` (the visitor's name, trimmed, or one made from the choices) and
    `brewLook` (`{ liquid, crema, fill, foam }`: colours mixed between palette ends, the brand's
    crema for the lightest roast and its day crema for the darkest; the method sets the fill and
    milk raises it).
  - **The cup** (`src/scene/cup/`): `brewSurface.ts` adapts a `brewLook` to the cup's liquid look
    (the crema, bloom or rosetta photograph by the foam; the level by the fill) and a grade tint on
    the photographs' browns: a pale golden hazel (`#c09560`) for the lightest crema, a deep brown
    (`#553220`) for the darkest, exactly 1 at the house espresso, in ratio between (fix round 1:
    the first, softer tint did not show the roast under the lamp). `BrewCup.tsx` was the hero cup
    at rest with a `source` for its coffee, easing each new choice in over 0.6 s (at once under
    reduced motion). `HeroCup` takes an optional `source`; `liquidSurface` has a `uTint` uniform
    that defaults to (1, 1, 1) and is skipped there, so the landing's cup is unchanged. **Replaced
    in S5** (see Task S5 below): the tint, `BrewCup.tsx` and its test are gone.
  - **The page** (`src/pages/Brew.tsx`): four fieldsets of radios (each option's note is its
    description), an optional name (at most 60 characters, as the cart keeps), one polite, atomic
    live line describing the cup and its price (it leaves the name out, so typing says nothing),
    "Add to order" (a `custom` line with the choice as `options`, its id built from the choice and
    the name, so the same drink twice is one line of two), the total on its own line inside the
    live region, each option's surcharge over its group's cheapest, and (until S5, which replaced
    it with the milk's cup sequence) the cup's still with the 3D over it on the visitor's first intent (`SceneHost`, `onDemand`), the whole host masked by a soft
    ellipse so the table shadow baked into the still never shows as a box on the plain page. Not in `lighthouserc.json` (ruling 5).
  - Not done here: the cup's tilt and spin controls on this page (optional in the rulings), and a
    look at the brewed colours on a GPU (the owner's PC cannot render them).

- Task 12, merged into `develop` (pull request #16): Story, Visit, Journal and Privacy.
  - **Journal** (`src/content/journal/`): one `.tsx` per post exporting a `JournalPost`
    (`{ slug, title, date, summary, Body }`, the type in `types.ts`); `index.ts` holds `POSTS`
    (newest first), `findPost(slug)` and `postDate(iso)` ("7 November 2026", read as a UTC calendar
    day). Four posts, 7 to 28 November 2026. `Journal.tsx` lists them with `<time dateTime>`;
    `JournalPost.tsx` renders `NotFound` for a slug that is no post.
  - **Route-owned titles** (`src/app/routeTitle.ts`): the shell's `useDocumentTitle` sets the title
    from `titleFor(pathname)` unless the page on that path has claimed one with
    `useRouteTitle(title)`. A post is "<title> · Journal · Umbrista"; `NotFound` always claims
    "Not found · Umbrista". The title effect moved out of `useRouteFocus`.
  - **Visit** (`src/pages/Visit.tsx`): the address in `<address>`; tonight's opening and closing
    from `openingWindow(cafeNight(now))`, formatted by `cafeClock`, now exported from
    `src/time/OpeningTime.tsx` (the landing's own formatter, so the clock is not re-derived): before
    opening "Tonight we open at … and close at 03:00 café time.", once open "Open tonight since …,
    until 03:00 café time." The map's labels are placed by arithmetic at the phone size (20 units,
    about 11.4 px at 375 px), the minor ones hidden below 40rem; streets are drawn in the quiet text
    colour at full strength, and the day tram label takes Slate (the day crema is 4.47:1). `src/pages/visit/CityMap.tsx` is the map: an inline
    SVG (about 3.5 KB) in a `<figure>`, `role="img"` named and described by its caption, every
    colour a token in `CityMap.css`. `/visit` is in `lighthouserc.json` (ruling 1).
  - **Story**: the street at dusk and the crema macro as full-width bands masked top and bottom
    (lazy, held at their aspect ratio); the people, Teo Vale, Lia Brandão and Amaro Lins, are
    invented and the page says so.
  - **Privacy**: the full notice, with the retention values verbatim from the plan's Global
    Constraints, and the cart sentence (`CART_KEY`) inside it. Data requests go to
    `https://github.com/rehrabbi/umbrista/issues`, with the warning to leave personal details out.
  - Not done here: a look at the redrawn map in a browser in both themes (the owner's PC cannot
    render); its label placement is checked by arithmetic, not by eye.
  - **Binding on Task 13 and 14** (controller rulings, fix round 1, so the privacy notice stays
    true):
    - **R1, rate limits:** never store a raw IP. Store a one-way keyed hash, HMAC-SHA-256 with a
      server-side secret, of the visitor's network address (the IPv4 address, or the IPv6 /64),
      and delete rate-limit rows after **24 hours**.
    - **R2, contact:** reservations and orders take a **phone number**, as the spec says, not
      "phone or email".
    - And the retention the notice states: reservations and orders deleted 30 days after their
      night, sign-ups kept until a deletion request, staff sessions 7 days, demo sessions 2 hours;
      the session cookie `HttpOnly` and carrying only a random code.

- Task 13, merged into `develop` (pull request #18): the backend foundation.
  - **Schema** (`db/migrations/`, plain SQL, applied in name order, each once, by
    `scripts/migrate.ts` as the owner role through `MIGRATE_DATABASE_URL`, each file in its own
    transaction with its row in `public.schema_migrations`, under an advisory lock).
    `0001_init.sql`: in `public`, `staff`, `reservations` (`night`, `arrives_at`, `party` 1 to 8,
    `name`, `phone`, `status` booked or seated), `orders` (`night`, `pickup_at`, `total` in
    hundredths of a crown, `status` placed, ready or collected), `order_lines` (`item_id` or
    `custom` with `options`, `qty`, `unit_price`), `subscribers` (unique on `lower(email)`),
    `sessions` (`token_hash`, a staff member or demo, `expires_at`), `rate_limits` and
    `idempotency_keys`, with checks on codes, lengths and ranges; the roles `umbrista_app` and
    `umbrista_demo`, created without passwords (Neon gets them out of band in Task 17; the test
    harness sets throwaway ones). `0002_demo.sql`: the schema `demo` with `reservations`,
    `orders`, `order_lines` and `subscribers` shaped like the real ones. `umbrista_app` has the
    `public` tables (staff read-only) and nothing in `demo`; `umbrista_demo` has only the `demo`
    tables and `public.demo_session(token_hash)`, a `SECURITY DEFINER` function that answers
    whether a hash is a live demo session. `0003_harden.sql` (fix round 1): the owner's later
    functions are not executable by `PUBLIC` by default (the global form of `ALTER DEFAULT
    PRIVILEGES`; the `IN SCHEMA` form cannot remove a global default), nobody but the owner may
    create in `public`, and both roles lose any superuser, createdb, createrole or bypassrls
    attribute they hold (cleared only if set, because Neon's owner is not a superuser).
  - **Server** (`server/`): `db.ts` (`pool('app' | 'demo')` from `DATABASE_URL` or
    `DEMO_DATABASE_URL`, never one for the other; `closePools`; since Task 18b, `checkRole` makes
    each pool run `select current_user` once before it hands out a connection, and refuse every use
    with `WrongDatabaseRole`, "wrong database role", unless it is `umbrista_app` or `umbrista_demo`
    respectively), `http.ts` (`json`, and `fail`,
    which sends only one of the fixed `MESSAGES`, and a generic one for anything else or any 5xx),
    `ratelimit.ts` (`visitorKey(req)`, an HMAC-SHA-256 under `RATE_LIMIT_SECRET` of `x-real-ip`'s
    network, IPv6 by /64, failing closed with `RateLimitUnavailable` without a secret of at least
    32 characters; `hit(key, bucket, limit, windowSec, db?)`, one atomic upsert in a fixed window,
    refusing any key that is not such a hash, and deleting up to 100 rows older than 24 hours on
    each call; the delete re-checks each row's age, and a failed sweep is ignored, never failing
    the request). Every spelling of an IPv4-mapped IPv6 address keys as the IPv4 address.
    `accountKey(email)` (Task 18b) is the same kind of hash of the trimmed, lower-cased email, with
    an `account:` prefix in its input so it never equals a visitor key.
  - **Shared** (`shared/`): `schemas.ts` (`ReservationInput`, `OrderInput`, `SubscriberInput`,
    zod, strict, trimmed and capped, with fixed field messages; names refuse control and
    invisible format characters (`\p{Cc}`, `\p{Cf}`); reservations and orders take a
    phone number, digits, spaces and `+ - ( )`, 7 to 20 characters with at least 7 digits, and no
    email; orders name menu ids or a brew's options, never a price) and `codes.ts` (`newCode`,
    `UMB-` and six unbiased random characters from `23456789ABCDEFGHJKMNPQRSTVWXYZ`; `isCode`).
  - **Tests**: Vitest has two projects, `web` (jsdom) and `server` (Node). The database tests
    (`server/migrations.test.ts`, the second half of `server/ratelimit.test.ts`) each create, migrate
    and drop a database of their own on `TEST_DATABASE_URL`, which must be `localhost` or
    `127.0.0.1`; unset, they skip and say so in the suite's name, and under `CI=true` they fail
    instead. CI's "Unit tests" job has a Postgres 17 service for them.
  - **Local database**: `docker-compose.yml` (Postgres 17 on 127.0.0.1, its password from `.env`)
    and `.env.example` (every server variable, placeholders only). Never run on the owner's PC.

- Task 14, merged into `develop` (pull request #19): Reserve, Order ahead and Join the list.
  - **Functions** (`api/`): `POST /api/reservations` → `201 { code }`, `POST /api/orders` →
    `201 { code, pickupAt, total }` (total in hundredths of a crown, the server's own),
    `POST /api/subscribers` → `201 {}` for a new and a known address alike. Each file exports a
    factory taking `{ now, pool }` (tests and the e2e server pass their own) and its default
    handler. All three go through `server/action.ts`, in this order: 405 not POST (with `Allow`);
    400 no `Idempotency-Key` or not a UUID, or a body that is not `application/json`; 413 over
    16 KB (`readJson` in `server/http.ts`, which also uses Vercel's parsed `req.body`); 422 with
    `{ error, fields }` from the schema (`fieldErrors` in `shared/schemas.ts`, never naming an
    unknown field); the stored reply for a repeated key, or 422 `keyReused` if its details
    changed; 422 with the café's rules; 429 with `Retry-After` (`hit(visitorKey(req), scope,
    perHour, 3600)`: reservations 5, orders 10, subscribers 5); then the record. Anything else is
    a generic 500, logged as the error's name and code only. A repeat is answered before the rate
    limit and the café's rules, so a retry never counts and a reply already given stands.
  - **Café-time rules** (`shared/booking.ts`, on `shared/hours.ts`, which gained `cafeTime(night,
    'HH:MM')`, `clockTime(at)` and `addNights`): reservations for tonight to 30 nights ahead
    (`MAX_NIGHTS_AHEAD`), arriving inside that night's window and not in the past; pickup tonight's
    café night only, inside the window and at least 10 minutes ahead (`PICKUP_LEAD_MINUTES`). A time
    before 03:00 is the next morning of the same café night. The pages offer quarter hours from the
    same module (`arrivalSlots`, `pickupSlots`, the latter 15 minutes ahead), each one accepted.
  - **Idempotency** (`server/idempotency.ts`, migration `0004_idempotency_request.sql`): the key
    is claimed (`insert ... on conflict do nothing`), the record made and the reply stored in one
    transaction, so a concurrent repeat waits and gets the same reply; `request` is an HMAC-SHA-256
    under `RATE_LIMIT_SECRET` of the checked body, binding the key to it. Each claim sweeps up to
    100 keys older than 24 hours (the privacy notice now says so).
  - **Repositories** (`server/repo/`): `insertReservation`, `priceOrder` and `insertOrder` (lines
    priced from `shared/menu.ts` or `brewPrice`, brew names from `brewName`), `addSubscriber`
    (`on conflict ((lower(email))) do nothing`), and `withNewCode` (a savepoint per try, retrying a
    code clash).
  - **Pages**: `src/api/client.ts` (`post<T>(path, body, key)`, `ApiError` whose message says what
    to do, `newKey`), `src/api/useSend.ts` (one request at a time, the same key for the same
    details, a new key when they change, an error toast that stays until closed), `SelectField` and
    `Confirmation` in the kit (the confirmation's heading takes focus; it carries the honesty note).
    Reserve, Order (the cart's lines with Remove, the cart cleared only after a 201) and Join (says
    no email is ever sent and news goes in the Journal). `StubPage` now serves only Staff.
  - **Tests**: unit tests for each piece; the database suites (repositories, idempotency, the
    functions: one record under concurrent repeats of a key, the sixth reservation a 429) run on
    CI's Postgres. `e2e/forms.spec.ts` runs against `e2e/api-server.ts` (port 4174, the built site
    and the handlers on one origin, a fixed clock from `e2e/forms-env.ts`) and reads the database
    after each form. The e2e job has its own Postgres 17 service, migrates it and gives
    `umbrista_app` a test-only password. `.vercelignore` keeps `api/**/*.test.ts` out of the
    deploy. `.gitleaksignore` lists one made-up test UUID by fingerprint.

- Task S3, merged into `develop` (pull request #23): the landing's hero sequence.
  - `src/pages/landing/heroProgress.ts`: `heroAt(journey)` = `clamp((journey − 1) / 4, 0, 1)` and
    `heroProgress`, a store derived from `journeyProgress` (`mapStore`) that tells its listeners
    only when the mapped value changes and listens to the journey only while it has listeners.
  - `src/pages/landing/CupStage.tsx`: the sticky, one-screen stage behind chapters 2 to 5, playing
    `FrameSequence id="hero"` (`fit` `cover` on landscape, `contain` on portrait, `mask="none"`, the
    still `loading="lazy"`), mounted only once the intent gate opens; `HeroStill`, one frame as a
    plain `<img>` for the still chapters, in a 16:9 box, its picture also waiting for the gate.
  - The pin: the stage's bottom margin is `-50svh` and `.journey[data-motion='scroll']::after` adds
    half a screen after the last chapter, so the stage pins exactly from journey 1 (frame 0) to
    journey 5 (frame 119); the journey is measured at the middle of the screen, the pin at its
    edges. `.journey[data-motion='scroll']` sets the night colour roles on `#0d1428`.
  - `src/pages/Landing.tsx`: `.journey[data-motion]` is `scroll` or `still`, and
    `data-journey` (`waiting`, `playing`) says whether the choreography has loaded (the e2e tests
    read it). Still (reduced motion, or the choreography failed) means no stage and no canvas: each
    chapter shows frames 15, 45, 75 and 105 of 120. `journeyScroll.ts` no longer sets `--lamp`.
  - The landing no longer uses `Journey`, `LivingBackground`, `HeroCup`, `CupControls` or
    `cupInput`; their files stay until S6. `e2e/living-background.spec.ts` is deleted and the cup
    tests in `e2e/landing-media.spec.ts` and `e2e/landing-chapter.spec.ts` are rewritten for the
    sequence.

- Task S4, merged into `develop` (pull request #24): the menu's drink turns.
  - `shared/menu.ts`: `sequence?: SequenceId` per item (a type-only import, so the file stays free
    of runtime imports for the server). Each drink names its own turn; Last Tram is `cup-crema`;
    snacks have none. `DRINKS` is the items with a sequence. The `model` field is removed.
  - `src/sequence/store.ts` now holds `mapStore` (moved from `heroProgress.ts`).
  - `src/menu/barProgress.ts` keeps only the bar's progress: `barProgress` (a `createStore`),
    `liveDrinks`, `barProgressAt` (now running on past the last drink to `count + 1`, as it starts
    at −1), `followBar`, and the new `useDrinkNear(index, count, follow)` (subscribed to one shared
    `mapStore` of the drink on screen, so it hears only when that drink changes; `drinkOnScreen` is
    private), `drinkTurnAt(progress, index)` and `drinkProgress(index, frames)`, a `mapStore` that
    rounds to the frame and inverts the turn.
  - **Turn phase** (fix round 1): `drinkTurnAt` = `(progress − index − 0.5) / 2`, clamped to ±0.5
    and wrapped into 0..1. A drink whose section is centred shows frame 0, the approved still (so a
    jump from the counter lands on the frame its still already shows); it is half way round as its
    section comes on screen and as it leaves, and holds there before and after. This assumes
    sections about one screen tall (see the browser checks in section 4).
  - **Turn direction**: the clips turn the drinks to the left as they play (checked on `cup-crema`
    and `lantern`: the handle and the rosetta's stem pass from right to left across the front). So
    scrolling down maps to `1 − turn`, and `DrinkStage` reads the `useTurn` offset negated: "Turn
    right", a drag to the right and the right arrow key all play the clip backwards, the same way
    scrolling down does.
  - `src/menu/DrinkStage.tsx`: after the intent gate, the drink on screen and its neighbours mount
    `FrameSequence` (`loading="lazy"`, soft mask, labels "Turn {name} left/right" and "{name}: use
    the left and right arrow keys to turn", alt from `drinkAlt` in `stills.ts`); every other drink
    is a plain lazy `<img>` of frame 0 at the same tier and in the same square. Under reduced motion
    every drink mounts the player (still and buttons only) and `useDrinkNear` subscribes to nothing.
    A drink whose section holds focus keeps its player too (`useHoldsFocus`), so scrolling away
    never drops a keyboard user's focus to the page. The hand turn (`useTurn`, read reversed) is
    held by `DrinkStage`, which never unmounts, so it survives the player going and coming back.
    The square leaves room for the player's button row; `.drink-copy` passes the pointer through so
    the buttons stay reachable on a short phone.
  - `src/menu/MenuCounter.tsx`: the same listbox; each place is `frameUrl(sequence, 'm', 0)` as a
    lazy `<img>` (360 × 360). No canvas.
  - Tests: `src/test/frames.ts` (fake images, 2D context and animation frames for pages that play
    sequences); `DrinkStage`, `MenuCounter` and `Menu` tests rewritten (the page test spies on
    `createFrameLoader`); `e2e/menu.spec.ts` is new. No existing e2e tested the 3D menu; the forms
    test's note that the menu reads the clock is corrected.
  - The menu's drink stills (`drink-<id>`, `cup-still` for Last Tram) are no longer read by the menu;
    the items' `still` field and the files stay (snacks still use theirs).

- Task S5, merged into `develop` (pull request #25): Brew's cup for the chosen milk.
  - `src/scene/cup/brewSurface.ts` now holds only `sequenceForMilk(milk)` and the `CupSequence`
    type: `none` → `cup-crema`, `spot` → `cup-bloom`, `whole` and `oat` → `cup-rosetta`, anything
    else → `cup-crema`. `brewSurface`, `blendBrew` and `GRADED_CREMA` (the roast's grade tint) had
    no user left and are removed with their tests. Only the milk moves the picture (owner decision);
    the beans, roast and method change the live description and price only, both unchanged.
  - `src/pages/Brew.tsx`: `CupTurn` plays the milk's cup with `FrameSequence` on a constant
    progress of 0 (no scroll on Brew: the cup rests at its front), soft mask, eager still (the first
    paint, 720 or 360 px square), labels "Turn your cup left/right" and "Your cup: use the left and
    right arrow keys to turn", an alt per cup. The `useTurn` offset is held by `CupTurn` (never
    unmounted) and read negated, as on the menu, so Turn right, the right arrow and a rightward drag
    turn the cup right, and the angle holds across a milk change.
  - **Milk change**: the new cup mounts under the old one in the same grid cell (`.brew-stage`,
    `.brew-layer`, keyed by sequence in a fixed order). The old layer is `inert` and `aria-hidden`
    and waits until the new figure is `data-live="ready"` (a `MutationObserver`), or at once
    before intent, or after 1 s at most; then it fades over `CROSSFADE_MS` (400 ms, `0.4s` in
    `Brew.css`) and unmounts, releasing its frames. A change during a fade drops the oldest cup, so
    never more than two players. Under reduced motion the still swaps at once at the same step.
  - **Fix round 1** (review): what leaves is the cup the visitor sees. While the old cup waits on
    top, a further change replaces only the undrawn new cup; picking the leaving cup again cancels
    the change (mid-fade too: it comes straight back and the other goes). Once the fade has begun,
    the drawn new cup leaves and the older one goes at once. Under reduced motion the cup is one
    layer (stable key) whose still changes source, so the old still shows until the new one loads.
    The crema cup's alt no longer names a colour. Tests now cover the real path, after intent: a
    change during the wait, picking back, the 1 s cap (`DRAWN_WAIT_MS`, exported) and unmounting
    mid-wait and mid-fade with no timer left. Left (minor M3): the leaving cup's loader keeps
    fetching its own frames during the wait; stopping it needs a `FrameSequence` change.
  - Brew no longer imports `SceneHost` or any 3D. No e2e pointed at Brew's 3D; `e2e/forms.spec.ts`
    is unchanged.

- Task S6 (pull request #26, merged): the 3D removed. Every
  file was removed only once nothing outside the removed set imported it (`git grep`).
  - **Removed code**: `src/scene/SceneHost.tsx` (with its CSS and both tests), `SceneCanvas.tsx`,
    `SceneBoundary.tsx`, `nightRoom.ts`, `quality.ts`, `scene-quality.ts`, `scene-ready.ts`,
    `visibility.ts` (with their tests), all of `src/scene/background/`, `src/scene/journey/Journey.tsx`
    (and test), and in `src/scene/cup/` `HeroCup`, `useCupModel`, `liquidSurface`, `liquidLook`,
    `physics`, `CupControls` and `cupInput` (with their tests and CSS); `src/test/r3f.tsx` and
    `e2e/software-gl.ts`. In `chapters.ts` the camera path (`camera`, `Orbit`, `CUP_REST`,
    `CUP_STILL_VIEW`, `orbitAt`) and the street's lamps (`DUSK`, `lampAt`, `lampsAt`) are gone;
    `progress.ts` loses `useJourneyProgress`. `src/test/setup.ts` no longer fakes WebGL
    (`setWebGL` is gone; every canvas context is null unless a test stands one in).
  - **Removed media and scripts**: `public/models/`, `scripts/models.mjs`, `scripts/cup-still/`,
    and the stills nothing reads any more: `cup-still`, the eight `drink-<id>` stills and the three
    `surface-*` textures, from `public/media/`, `src/media/manifest.ts` (no more texture kind) and
    `scripts/media.mjs` (which no longer makes transparent stills); the drinks' `still` field in
    `shared/menu.ts` (snacks keep theirs).
  - **Removed dependencies**: `three`, `@react-three/fiber`, `@react-three/drei`, `@types/three`
    and `@gltf-transform/cli` (with `npm uninstall --package-lock-only`: only `package.json` and
    the lockfile changed, 235 packages fewer), the `models` and `cup-still` scripts, and the raised
    `chunkSizeWarningLimit` in `vite.config.ts`.
  - **CI**: Playwright no longer launches Chromium with SwiftShader (`--use-angle=swiftshader`,
    `--enable-unsafe-swiftshader`): no page needs WebGL. The Lighthouse job's comment about the
    missing GPU is gone. No job or required check is renamed.
  - **Kept**: `src/scene/gate.ts` (the intent gate, used by every sequence; `src/scene/` still
    holds `journey/` and `cup/`, so it stays where it is), `src/scene/journey/chapters.ts` and
    `progress.ts` (the landing reads them), and `src/scene/cup/brewSurface.ts` (`sequenceForMilk`,
    used by Brew; left in place to keep the move out of a removal). The masters in `media-src/`
    are untouched.

- Task 15 (pull request #27, merged, archived as `merged/task-15-staff`): staff sign-in and the
  staff view.
  - **Migration** `0005_status_changes.sql`: `status_changed_at timestamptz` and
    `status_changed_by uuid references public.staff (id) on delete set null` on `public.reservations`
    and `public.orders`; the same two columns, with no foreign key, on `demo.reservations` and
    `demo.orders`. `umbrista_app`'s table-wide `UPDATE` on those two tables (from 0001) is revoked
    and replaced by `UPDATE (status, status_changed_at, status_changed_by)` only: the functions only
    insert reservations and orders, so nothing else needs it.
  - **Passwords** (`server/password.ts`, `bcryptjs` 3.0.3, pinned): `hashPassword(password, cost =
    12)`, `verifyPassword` (false, never a throw, for a hash that is not one), `DUMMY_HASH` (a
    cost-12 hash written by hand, which no password is known to match) and `passwordProblem` (new
    passwords: typed twice, 12 to 200 characters, and no longer than the 72 bytes bcrypt reads).
  - **Sessions** (`server/session.ts`): `createSession(staffId | null, demo, db?)` returns a token of
    32 random bytes in base64url; only its SHA-256 (hex) is stored, with `expires_at` 7 days ahead
    (2 hours for a demo session). `readSession(req, db?)` reads the `__Host-umbrista_session` cookie and
    returns `{ staffId, demo }` or null (no cookie, malformed, unknown, or `expires_at <= now()`; a
    malformed cookie never reaches the database). No sliding renewal. `endSession` deletes the row.
    Cookie: `__Host-umbrista_session=<token>; HttpOnly; Secure; SameSite=Lax; Path=/; Max-Age=604800`;
    cleared with `Max-Age=0`. Each new session sweeps up to 100 expired ones. *Deviation from the
    plan (Task 18b, audit L10):* the plan names the cookie `umbrista_session`; it carries the
    `__Host-` prefix so the browser refuses it unless it is Secure, `Path=/` and has no `Domain`,
    and no subdomain of a future custom domain can plant a session. A cookie under the old name is
    not a session (anyone signed in before the rename signs in again).
  - **Functions** (`api/staff/`, plumbing in `server/staff.ts`): `POST login` (`{ email, password }`,
    zod in `shared/staff.ts`: email ≤ 254 and a valid address as `create-staff` requires, so
    ASCII only, password 1 to 200; 400 otherwise, before any limit counts) counts
    `hit(visitorKey(req), 'staff-login', 10, 900)` before bcrypt (the 11th in 15 minutes is 429 with
    `Retry-After`) and then `hit(accountKey(email), 'staff-login-account', 20, 3600)` (Task 18b: the
    21st on one address in an hour, from any visitors and known or not, is the same 429; RUNBOOK §6
    says how to clear it), then runs exactly one `verifyPassword`, against `DUMMY_HASH` for an
    unknown email, and answers a wrong password and an unknown email with the same 401 `MESSAGES.signIn` ("That
    email and password do not match."); on success a session, the cookie and 204. `POST logout`
    (`{}`, JSON required like every staff POST, 400 otherwise) deletes the session and clears the
    cookie, 204 with or without a session. `GET me` → `{ demo, name }`. `GET
    list?kind=reservations|orders|subscribers` → `{ tonight, rows, truncated }`, reservations and
    orders from `cafeNight(now)` on, by night then time (orders with their lines), sign-ups newest
    first, 200 rows (`LIST_LIMIT`, `shared/staff.ts`) at most; each list fetches 201 and `truncated`
    says more exist, and the page then shows "Showing the first 200. More are not shown." under the
    table's caption (Task 18b). `POST update` (`{ kind, id, status }`) → 204 (changed, or already
    that status, who and when then untouched); 422 for a status the kind does not have or one that would move backwards
    (booked → seated; placed → ready → collected, placed → collected); 404, the same body, for an id
    that is not a UUID string (of any length or type) or not a record; status, `now()` and the staff id in one statement. All but
    login and logout need a session (401 `MESSAGES.unauthorized`); every staff POST whose `Origin`
    is not the request's own host is 403 (`sameOrigin` in `server/http.ts`), and since Task 18b so
    is every POST to the public forms (`server/action.ts`, right after the method check); every
    reply is `Cache-Control: no-store`; failures are logged by kind and code only.
  - **The Task 16 spot**: `recordsFor(session, call)` in `server/staff.ts` is the one place a demo
    session is told apart. Today it gives a demo session no records (401 from list and update), so a
    demo session can never read real rows; `me` answers a demo session `{ demo: true, name: 'Demo' }`.
  - **`npm run create-staff -- --email … --name …`** (`scripts/create-staff.ts`): asks for the
    password twice with the terminal's echo muted (refuses to run without a terminal), checks it with
    `passwordProblem`, hashes it at cost 12, and inserts as the owner through `MIGRATE_DATABASE_URL`
    (the app's role can read staff but never add one). Never prints the password or the hash.
  - **Page** (`src/pages/Staff.tsx`, `src/pages/staff/`, `src/api/staff.ts`): signed out, a sign-in
    form (`autocomplete` `username` and `current-password`, nothing blocking a password manager,
    refusals announced in a `role="alert"` line, the email kept; if the check after a right password
    fails or finds no session, the form says so and is free again); signed in, one `h1`, "Signed in as
    …", Sign out, and three tables captioned Reservations, Orders and The list, the code (or email
    address) as each row's header, tonight first, with Seat, Ready and Collected as real buttons
    named with the code ("Seat UMB-7KQ2XD"). A row changes only after the server's 204; focus then
    moves to the row's next action, or to its header (`tabIndex={-1}`), and the change is said
    through the toasts' polite region ("Table UMB-7KQ2XD seated.", "Order UMB-7KQ2XD ready."). A 404
    or 422 from a change loads that list again; each list has a Refresh button. A 401 at any point
    goes back to sign-in with "Your session has ended". The page renders `<meta
    name="robots" content="noindex">` (React 19 places it in the head).
    `src/pages/StubPage.tsx` is no longer used by any page; it is left in place.
  - **Privacy notice**: a "Staff accounts" entry (name, email address, a bcrypt hash of the
    password, kept until the account is removed) and a "Staff actions" entry (which staff member
    changed a status and when, kept as long as the reservation or order).
  - **Fix round 1** (the Task 15 review: I1, I2, M1 to M4, M6, M8, M9): the sign-in recovery, the
    kept focus and announcement, Refresh, the JSON-only logout and the 404 for any non-UUID id, as
    above; `DUMMY_HASH` is pinned to a full 60-character cost-12 hash (bcryptjs refuses any other
    length with no work); migration 0005's header says how it would be undone (migrations only go
    forward); `create-staff` keeps no readline history.
  - **Tests**: `server/password.test.ts`, `server/session.test.ts`, `server/repo/staff.test.ts`,
    `api/staff/{login,logout,me,list,update}.test.ts` (the same-work check counts `verifyPassword`
    calls through the real login handler with a spy, never wall-clock time) and
    `src/pages/Staff.test.tsx`; `e2e/staff.spec.ts` adds a staff member as the owner, reserves and
    orders through the real API, signs in, seats and readies them, reads who and when from the
    database, signs out and checks the list is then 401. `e2e/api-server.ts` mounts the five staff
    functions.

- Task 16 (pull request #28, merged, archived as `merged/task-16-staff-demo`): the staff demo and the nightly job.
  - **The dataset per session** (review M10): `server/repo/staff.ts` takes a `Dataset` (`public` or
    `demo`) and names its tables from a fixed map (`DATASETS`), never by rewriting SQL;
    `recordsFor(session, call)` in `server/staff.ts` returns `{ pool, dataset }`: the demo role's pool
    and `demo` for a demo session, the app's pool and `public` for a real one. Sessions are always
    read through the app's pool. A demo session's status change leaves `status_changed_by` null. A
    demo session sending a real record's id, and a real session sending a demo record's id, gets the
    same 404 as a missing record and changes nothing (Review Focus 5). `StaffDeps.demoPool` lets tests
    and the e2e server give their own demo pool; by default it is `pool('demo')` (`DEMO_DATABASE_URL`).
  - **`POST /api/staff/demo`** (`api/staff/demo.ts`): JSON-only and same-origin like every staff POST;
    `hit(visitorKey(req), 'staff-demo', 20, 3600)` (the 21st is 429 with `Retry-After`); re-seeds the
    demo if it has drifted from tonight (`ensureDemo`); ends any session the browser already had (its
    cookie is replaced); then `createSession(null, true)` and the 2-hour cookie, 204. `me` answers a
    demo session `{ demo: true, name: 'Demo' }`.
  - **The seed** (`server/demo.ts`): `demoSeed(now)` is a fixed set for the café night current at
    `now`: 8 reservations tonight and 2 the next night (`UMB-DEMRA2` to `UMB-DEMRK3`), 6 orders tonight
    (`UMB-DEMPA2` to `UMB-DEMPF7`, priced by `priceOrder`, two with brewed drinks) and 5 sign-ups on
    `example.com`, joined 1 to 15 nights before. Invented names; phones `555-0101` to `555-0116` (the
    range set aside for fiction); every time between 21:30 and 01:45 café time, inside every night's
    opening hours all year. Each record is written as the real forms would send it (the tests parse
    them with the same schemas). `seedDemo(client, now)` empties `demo.*` and inserts the seed in one
    transaction on one connection, under an advisory lock (`pg_advisory_xact_lock(1312016)`), as the
    demo role. `ensureDemo(pool, now)` re-seeds only when `UMB-DEMRA2` is not there for tonight (the
    spec's "and when it drifts"). `npm run seed-demo` (`scripts/seed-demo.ts`) does it by hand through
    `DEMO_DATABASE_URL`.
  - **The nightly job** (`api/cron/nightly.ts`, `GET /api/cron/nightly`): 401 unless `Authorization:
    Bearer <CRON_SECRET>` (both sides SHA-256-hashed, then `timingSafeEqual`); with `CRON_SECRET`
    unset, empty or shorter than 16 characters every request is 401 (fail closed). It re-seeds the
    demo as `umbrista_demo`, then, as `umbrista_app`, deletes reservations and orders whose night is
    before café night minus 30 (lines cascade), sessions with `expires_at <= now()` (staff and demo),
    `rate_limits` with `window_start` older than 24 hours and `idempotency_keys` older than 24 hours.
    Sign-ups are kept. The two halves are independent (one failing does not stop the other) and
    either failing is a generic 500. It logs only counts. 204; running it twice is harmless.
  - **`vercel.json`** holds only `crons`: `/api/cron/nightly` at `30 4 * * *`. Vercel's crons are in
    UTC: 04:30 UTC is 04:30 in Lisbon in winter (UTC+0) and 05:30 in summer (UTC+1), after the 03:00
    close either way. On the Hobby plan a daily cron may fire at any minute within its hour (04:00 to
    04:59 UTC), still after closing.
  - **Migration `0006_nightly.sql`** (review M7): the job never uses the owner. `umbrista_app`
    already had `DELETE` on every table the job deletes from (0001), so it gets nothing new, and
    loses the `DELETE` it never used on `public.subscribers` and `public.order_lines` (an order's
    lines go by the foreign key's cascade, which runs with the table owner's rights).
    `umbrista_demo`'s table-wide `UPDATE` (0002) is narrowed to `UPDATE (status, status_changed_at,
    status_changed_by)` on `demo.reservations` and `demo.orders`, and taken away on
    `demo.order_lines` and `demo.subscribers`; the seed only deletes and inserts. It also loses
    `EXECUTE` on `public.demo_session` (sessions are read through the app's role), so it has no
    privilege on any table or function in `public`.
  - **Page**: signed out, "No account?" and a "Try the staff view" button under the sign-in form
    (`src/pages/staff/DemoEntry.tsx`; a refusal is said in a `role="alert"` line and the button is
    free again). In a demo session the same tables and buttons, under a banner, a region named
    "Demo": "This is the demo: invented records, reset every night.", with "Leave the demo" (the
    logout call) in place of Sign out.
  - **Privacy notice**: a demo session belongs to no one (no account, no personal data, only
    invented records), and every night after closing a scheduled job deletes whatever has passed the
    limits. The retention values are unchanged.
  - **Tests**: `server/demo.test.ts` (the seed is deterministic, valid for the real schemas, inside
    the opening hours across the clock changes, priced like the API; database: demo rows equal the
    seed, re-seeding puts back changes, a failed seed rolls back, drift, two at once),
    `api/staff/demo.test.ts` (Review Focus 5 both ways, the 2-hour session, the 21st start is 429),
    `api/cron/nightly.test.ts` (401 without, with a wrong, and with an unset secret; after the job the
    demo equals the seed and real rows past retention are gone while those inside stay; twice is
    harmless; the log holds only counts), `server/migrations.test.ts` (0006's grants),
    `src/pages/Staff.test.tsx` (the entrance, the banner on the demo screen and never on a real one,
    leaving) and `e2e/staff-demo.spec.ts` (start, banner and seed rows, seat a demo table, `demo`
    changed and `public` did not, leave). CI's e2e job now has `DEMO_DATABASE_URL` and sets the demo
    role's test-only password.
  - **Fix round 1** (the Task 16 review: I1, M1 to M4, M6):
    - I1 and M6 as in the migration above, with `server/migrations.test.ts` asserting the app role
      may delete only from `reservations`, `orders`, `sessions`, `rate_limits` and
      `idempotency_keys`, that an order's lines still go with it, and that the demo role cannot run
      `demo_session`.
    - M1: `ensureDemo` checks for drift again once the seed's lock is held
      (`seedDemo(client, now, { onlyIfDrifted: true })` writes nothing and answers null when the
      demo is current), so starts arriving together re-seed once.
    - M2: a test that a refused (429) start never reaches the demo database or the sessions.
    - M3: the retention deletes run in one transaction on one connection; any failure rolls them all
      back (nothing half deleted), the re-seed still runs, and the reply is a generic 500 with a
      code-only log. Tested both ways.
    - M4: after signing in or starting the demo, focus moves to "Signed in as" or the demo banner
      (`tabIndex={-1}`); after signing out, leaving the demo or a session ending, to the email
      field. On first arrival focus stays where the route puts it (the `h1`).
  - **Left as is (review M5)**: rate-limit rows and repeat-protection keys can live up to about 48
    hours without traffic. A row written just after a run passes 24 hours a day later, and the next
    run can be most of a day after that; with traffic the per-request sweeps close the gap. "Deleted
    after 24 hours" and "a scheduled job deletes whatever has passed these limits every night" stay
    literally true. If exactness is wanted later, say "deleted within a day of passing these
    limits".

- Task 17, the code parts (pull request #29, in review, on `task/17-deploy-prep`): the deploy
  preparation. The owner's parts (Neon, Vercel, the role passwords, the environment, the first
  deploy and its checks) are not done; they are written out in `docs/RUNBOOK.md`.
  - **ES modules on Vercel (gate (a))**: every relative import in `api/`, `server/` and `shared/`
    names its file with `.js`. `tsconfig.functions.json` checks that code with NodeNext resolution
    (part of `tsc -b`), so a missing extension is a type error. `npm run check:functions` (CI's
    "Lint and types" job) compiles it to `node_modules/.tmp/functions` and imports every function
    with Node's own loader, failing on `ERR_MODULE_NOT_FOUND`. The front end still resolves
    `shared/` with Vite's bundler resolution, which maps `.js` to the `.ts` file.
  - **`vercel.json`**: on every route the Content Security Policy from the plan's Global
    Constraints, verbatim, with nothing added; `Strict-Transport-Security` (two years,
    subdomains, preload), `X-Content-Type-Options: nosniff`, `Referrer-Policy:
    strict-origin-when-cross-origin`, a `Permissions-Policy` denying camera, microphone,
    geolocation, payment and usb, `X-Frame-Options: DENY` and `Cross-Origin-Opener-Policy:
    same-origin`. `X-Robots-Tag: noindex` on `/staff`, `/staff/(.*)` and `/api/staff/(.*)`
    (gate (e)). `/assets/`, `/media/` and `/sequences/` get `public, max-age=86400,
    stale-while-revalidate=604800` (review M1; `/assets/` had a year's immutable cache until the
    first preview showed Vercel sends it on a 404 too); `no-store` on `/api/`; pages keep Vercel's
    default (revalidated every time). One rewrite: every path that is not a file and not under
    `/api/`, `/assets/`, `/media/` or `/sequences/` goes to `/spa.html`, so a missing chunk, still or
    frame is a 404, never the app's HTML cached under an asset's name (review I1). The cron is
    unchanged.
  - **The inline script is gone.** The build writes the page twice (`vite.config.ts`,
    `preloadHeroPoster`): `index.html`, which Vercel serves at `/`, carries the hero poster's
    preload as a plain `<link rel="preload" as="image">` (with the picture's own `imagesrcset` and
    `imagesizes`, and `fetchpriority="high"`); `spa.html`, the same page without it, serves every
    other route through the rewrite. Same effect as the script (the preload only on `/`), no
    script, no hash in the CSP. `npm run preview` (Vite's own server) serves `index.html`
    everywhere, so there every route gets the preload.
  - **`scripts/serve-with-headers.mjs`** serves `dist/` with the headers and rewrites parsed from
    `vercel.json` (no value repeated), with compression and byte ranges as on Vercel. The
    Playwright site (4173) and the Lighthouse budget run on it; `e2e/api-server.ts` (the forms'
    server, 4174) uses the same handler with the functions mounted. So CI exercises the real CSP.
  - **`e2e/smoke.spec.ts`**: every route answers 200 with the exact CSP and the security headers,
    its served HTML has no inline script, inline style or `style=`, the preload is on `/` only, and
    the page reports no CSP violation (`securitypolicyviolation`) and no console error; `/staff`
    carries `X-Robots-Tag: noindex`; `/api/staff/me` carries the CSP, noindex and `no-store`, and
    answers POST with 405 and `Allow: GET`.
  - **A real violation fixed**: zod 4 compiles object parsers with `new Function`, and first tries
    whether it may; the CSP refuses it and Chrome reports even the caught try. `shared/zod.ts` sets
    `z.config({ jitless: true })` before any schema is built, and `shared/schemas.ts` and
    `shared/staff.ts` take `z` from it (tested in `shared/zod.test.ts`).
  - **Methods**: `api/methods.test.ts` calls each deployed handler with every other method and
    expects 405 with its `Allow`; a function added to `api/` without its line there fails.
  - **Review fix round 1**: I1 and M1 above; the runbook sets role passwords with `psql`'s
    `\password`, writes the demo role's string into `.env` before its password is dropped (seeding
    stays optional), clears Windows clipboard history and checks cloud clipboard sync is off, and
    checks protected previews in the browser (curl on production). Commit `3c860a4` has no bullet
    body; it stays (no force-push).
  - **Parked from the review** (follow-ups, none blocking the deploy):
    - **The smoke test's `/api/` exception (M2).** `e2e/smoke.spec.ts` ignores every "Failed to
      load resource" under `/api/` on the site-only server (4173), which has no functions. It hides
      no CSP violation (those go through their own listener), but a page that calls a missing
      endpoint on load would pass, and `/staff` is tested with a 404 where production answers 401.
      Better: drop the exception and answer only `/api/staff/me` with a 401 through `page.route`
      in the `/staff` case.
    - **CSP checks stop at page load (M3).** The listener is read at the `load` event, so the
      landing's deferred loops, the frames after the intent gate and anything later are covered
      only by the other specs' console checks and Lighthouse. Better: register the
      `securitypolicyviolation` init script in a shared fixture every spec uses, or scroll the
      landing and wait for the delayed media before reading it.
    - **Nothing enforces `z` from `shared/zod.ts` (M4).** A browser module that imports `zod`
      directly and is evaluated first would bring the eval probe back. Better: an oxlint
      `no-restricted-imports` rule for `zod` in `src/` and `shared/`, except `shared/zod.ts`.
    - **The CI functions check is not Vercel's compiler (M8).** `check:functions` compiles with
      `tsconfig.functions.json` through `tsc`; `@vercel/node` compiles each function itself, with
      the root `tsconfig.json`. Missing extensions are fully covered (the specifiers are the same
      either way), but module format or type-only import elision could differ. Signed off on
      2026-12-11: the first preview's `/api/staff/me` answered 401 (gate (a)).
    - **Stale tabs after a deploy**: fixed in Task 19 (a reload on `vite:preloadError` and a
      route error boundary; section 1).

## 4. Exact next step

1. **Task 17, the rest**: everything but one confirmed cron run is done (section 1), gates (a),
   (c), (e) and (f) included. The cron run (gates (b) and (d)) can only follow the first night in
   production.
2. **Task 18, on the preview**: the audits ran on 2026-12-11 and found nothing at Medium or
   above (section 1, "Task 18's preview audits"). The owner's own checks passed the same day: a
   run with a real screen reader (Windows Narrator) and a scroll of the landing with the system's
   animations turned off. The phone landing's empty band under the cup stays (the owner's
   decision, 2026-12-11). Task 18 is done; Lighthouse runs on production in Task 19.
3. **Task 19, what is left**: v1.0.0 is merged, deployed and checked on production (section 1).
   - One run of the nightly job: the first scheduled run is at 04:30 UTC, after the first night;
     confirm it in the Vercel project's Settings, Cron Jobs (a `204`), or start it there with
     "Run" (the secret is write-only, so not by hand with `curl`). This also closes Task 17's
     gates (b) and (d).
   - Tagged and published on the owner's word (2026-12-11): `v1.0.0` at `805bbb8` and `v1.0.1`
     at `3574216`, annotated tags on `main`, each GitHub release carrying its changelog section;
     v1.0.1 is marked latest.
   - **v1.0.1 is live** (release pull request #47, merge commit `3574216`, merged on the
     owner's word): `/robots.txt` answers as plain text on production, and PageSpeed's mobile
     run of `/visit` now scores 100 in all four categories (SEO was 91). Dependabot's alerts are
     closed. What it carries: `public/robots.txt` (it keeps crawlers out of `/api/`
     only; `/staff` stays crawlable so its `noindex` is read), the one thing PageSpeed's SEO audit
     found; and Lighthouse CI 0.17, which drops `glob` and `minimatch` and so closes both
     Dependabot alerts. Dependabot raises security fixes against the default branch, `main`, which
     takes releases only, so its own pull requests (#42, #43) are not merged: the same bump went
     through `develop`; Dependabot closed both once `main` had it.
   - **v1.1.0, on the owner's word (2026-12-12)**: the header is a compact, centred,
     see-through bar that slides away on scroll down and returns on scroll up (the landing's hero
     runs up under it), and the cup film under the hero fades in from the navy at its top and
     left instead of starting at hard edges (pull request #50). **Live** (release pull request
     #52, merge commit `e72b902`), checked on production: the bar is centred, sits over the hero,
     hides on scroll down and returns on scroll up; all twelve routes answer 200. Tagged `v1.1.0`
     at `e72b902` and published as the latest GitHub release.
   - **v1.1.1, on the owner's word (2026-12-12)**: by day the hero is light and the journey stays
     night, so the two met at a hard line under the hero (older than v1.1.0). The journey's top
     now fades from the hero's colour into its navy (`src/pages/Landing.css`,
     `.journey[data-motion='scroll']::before`); at night nothing visible changes. **Live**
     (release pull request #55, merge commit `5a14ca0`), checked on production by day: the hero
     fades into the journey with no line, and all twelve routes answer 200. Tagged `v1.1.1` at
     `5a14ca0` and published as the latest GitHub release.
   - **v1.2.0, on the owner's word (2026-12-12), pull request #57**: the site is night only
     (the day set, `TimeOfDay`, `useNight`, the night store and the "See it at night" switch are
     removed; `docs/brand.md` keeps the day column as a record), so v1.1.1's daytime fade went
     too. The chapter numbers are gone, the journey's chapters are 62svh while the film plays (a
     screen of bare navy sat between headlines), and the type moves: chapter headlines rise letter
     by letter as they arrive (`KineticTitle`, as the hero's title), and so does every page's
     plain-text `PageHeading`. **Live** (release pull request #59, merge commit `e2b4c2a`),
     checked on production: night navy at any hour, no switch, no numbers, the next headline in
     view, letters rising; all twelve routes answer 200. Tagged `v1.2.0` at `e2b4c2a` and
     published as the latest GitHub release.
   - **v1.3.0, on the owner's word (2026-12-12), pull request #61**: the owner found every
     headline rising the same way uncreative, so each landing line is designed and moved the way
     its words read (approved from a standalone preview first). `landing/ChapterLines.tsx` draws
     each line (the sentence stays visually hidden text, the drawing is `aria-hidden`, and a test
     checks the drawing still spells each `CHAPTERS` line); `landing/ChapterLines.css` moves it.
     The hero plays once on load (the light goes out, the sign comes on); chapters 2 to 5 follow
     the scroll through `--p`, which `landing/lineProgress.ts` keeps at 0..1 as the headline
     climbs to 35% of the screen (default 1, so reduced motion shows the finished design).
     `KineticTitle` stays for the other pages' headings. Everything that follows the scroll moves
     by transform, opacity, filter or colour only (a letter-spacing stretch first failed the e2e
     no-layout-shift check). **Live** (release pull request #63, merge commit `d32b3c3`), checked
     on production: the sign lit, each chapter's `--p` running 0.5 to 1 as its line climbs, the
     sentences read as text, no layout shift; all twelve routes answer 200. Tagged `v1.3.0` at
     `d32b3c3` and published as the latest GitHub release.
   - **v1.4.0, on the owner's word (2026-12-12), pull request #65**: the owner asked for the
     same treatment on the other pages, approved a standalone preview of six designs, and said
     build them. `src/ui/heading-art/` draws them, one component and stylesheet per page
     (`MenuArt`, `BrewArt`, `StoryArt`, `VisitArt`, `JournalArt`, `ReserveArt`), and
     `PageHeading` takes one as an `art` prop: the title stays as visually hidden text, the
     drawing is `aria-hidden`, and `KineticTitle` is then skipped. Each is imported only by its
     own page so it rides in that page's bundle: a first version shipped them as one shared chunk,
     and the extra stylesheet request put `/menu`'s LCP over the 2500 ms Lighthouse budget (2545
     and 2513 ms). The shared pieces (`ArtLetters`, `ArtVars`, the base CSS) sit in
     `PageHeading`, which is in the main bundle already. Each design plays once on load, only with
     motion allowed (CSS keyframes, no JavaScript); the rules outside each motion block are the
     finished design, so reduced motion shows it still. The menu board's counts come from the menu data. Order ahead, Join the
     list, the journal posts, the staff pages and the error pages keep the letter-by-letter rise.
     Checked locally at 1440x860 and at 390x844 with reduced motion (no overflow, no animation).
     **Live** (release pull request #67, merge commit `ff65a62`), checked on production: all six
     headings drawn, each read by its plain title with the drawing `aria-hidden`, each playing on
     open; all twelve routes answer 200. Tagged `v1.4.0` at `ff65a62` and published as the
     latest GitHub release.
   - **v1.5.0, on the owner's word (2026-12-12), pull requests #69 and #70**: the owner asked for an
     opaque nav, more happening on the landing than its lines (the cup "just stationary"), a
     creative footer in place of the last chapter's buttons (a reel of seven footers as
     inspiration), and everything bolder. The nav is solid (`Nav.css`, no backdrop blur). On a
     wide landscape screen the hero cup moves: `landing/cupPose.ts` gives each chapter a spot and
     size, gliding between them with the journey progress, written by `CupStage` as `--cup-x`,
     `--cup-scale` and `--side`; the frame is masked to a pool of light so it can stand anywhere,
     the scrim follows `--side`, and the pour and the last cup put their copy on the right
     (`Landing.css`). `landing/JourneyProps.tsx` lays photographs from `public/media` and drawn
     beans over each chapter, drifting by depth with `--pass` (a new measure in
     `lineProgress.ts`); the photographs load only after intent, into fixed boxes, and step aside
     on a phone or held upright. All of it only while the hero plays, so reduced motion keeps the
     still chapters. The footer (`src/ui/Footer.tsx`) is a "Last call" nav of four large rows
     (step-in from alternate sides and the drip of the name are scroll-driven animations, only
     with motion allowed and where supported; elsewhere the finished design shows), and the
     landing's "Where next" links moved into it. Checked locally at 1440x860 and 390x844: the
     cup's four poses, no sideways overflow, a focused row filled orange.
     To keep `/menu`'s text LCP inside its 2500 ms budget after this, the footer loads after
     `load` and idle (`src/app/late.tsx`, `useAfterLoad`), the props load only while the hero
     plays, and `main.tsx` starts fetching the opened route's chunk before the first render
     (`preloadPage` in `routes.tsx`).
   - **Then every page (owner's word, 2026-12-12: "that type of creativity in every page")**: a
     small kit in `src/ui/scene`: `Scatter` (drawn beans drifting by depth with the scroll,
     loaded lazily after load through `LateScatter` in `src/app/late.tsx`) and `GhostWord` (a
     huge outlined word, `side` beside a narrow column, `edge` at a wide page's right edge,
     `behind` across its part). Story: beans, photographs that settle with a word across them,
     the people as tilted notes stepping in, the craft counted up in four numbers (an `@property`
     integer animated by the scroll). Visit: the address large, the Night Line's tram crossing
     the screen past the Lanternas stop (`NightLine` in `Visit.tsx`), the ways numbered. Journal:
     entries numbered (oldest 01) stepping in from alternate sides, "After hours" down the edge.
     Brew: the chosen method over the cup. Menu: "After midnight" behind the snacks. Reserve,
     Order, Join: a word beside the form ("Tonight", "Pick up", "The list", and others once
     done). Privacy: "Kept close". Not found: a lamp swinging over a huge 404 (no flicker, for
     photosensitivity). Every move is a transform; scroll-driven parts sit inside
     `@supports (animation-timeline: view())` and the reduced-motion guard. `App.css` clips
     sideways overflow on `.shell-main`. Checked locally at 1920 wide and at 390: no sideways
     overflow on any page.
     **Live** (release pull request #72, merge commit `cf1bcd5`), checked on production: all
     twelve routes answer 200 and the served bundle carries the late footer, the beans and the
     Night Line. Tagged `v1.5.0` at `cf1bcd5` and published as the latest GitHub release.
   - **v1.5.1, on the owner's word (2026-12-12), pull request #74**: the owner reported that
     changing page kept the last page's scroll, so a footer link landed on the next page's
     footer. Nothing ever reset the scroll on a route change; the taller footer made it obvious.
     `src/app/useScrollToTop.ts` (called in `App`) jumps to the top before paint on each change of
     path, through Lenis when it is on; back and forward (POP) and links to a `#section` are left
     alone. Checked locally with smooth scrolling on: footer links and leaving the landing
     mid-journey open the next page at 0, and back returns down the page.
     **Live** (release pull request #76, merge commit `9d5c748`), checked on production: all
     twelve routes answer 200 and the served bundle carries the scroll reset. Tagged `v1.5.1` at
     `9d5c748` and published as the latest GitHub release.
   - **v1.6.0, on the owner's word (2026-12-12), pull request #78**: the owner asked for the site
     to feel more cinematic, "drama, effects, and such". `src/ui/scene/Film.tsx` (lazy, mounted in
     `App` after load like the footer, `aria-hidden`, no pointer events, z-index 45 over the nav)
     lays an SVG grain (jumped by transforms) and a corner vignette over every page, and plays a
     cut on each change of path (never the first page): black between two bars with orange
     edges that part. `Film.css` also brings the focus pull (a scroll-driven blur and scale on
     the Story, Visit, Privacy, snacks, Journal and drink headings). The landing's
     `JourneyProps` adds an anamorphic flare per chapter, driven by `--pass`, and in the last cup
     fixed letterbox bars with a closing line; Story's bands get a sweeping flare
     (`drop-shadow`, since Story's test forbids `box-shadow` and `border-radius`). Reduced motion:
     still grain, no cut, no focus pull. Checked locally at a narrow window: the flare on the
     pour, the letterbox at the last cup, the cut opening Story.
     **Live** (release pull request #80, merge commit `72815d8`), checked on production: all
     twelve routes answer 200 and the served bundle carries the film chunk. Tagged `v1.6.0` at
     `72815d8` and published as the latest GitHub release.
   - **The film look removed, on the owner's word (2026-12-12), pull request #82**: the owner saw a
     vertical line moving left and right; it was the grain's SVG, which resolved to about half a
     wide screen's width. The owner did not want the film look ("not what I meant by
     cinematic"), so all of #78 was taken out (`b6427a8^` restored) and the site asked to be
     immersive instead. Their picks: full-screen scenes, depth that follows the visitor, ambient
     sound (not the darker lighting).
   - **v1.7.0, immersive, on the owner's word (2026-12-12)**: three pull requests.
     - **#83, scenes**: Story's three parts are pinned full-screen scenes (`Scene` in Story.tsx,
       `.story-set` sticky behind `.story-part`, pushing in over a named view timeline); Visit's
       tram and ways sit over the pinned hill street (`.visit-scene`); on the landing,
       `landing/world.ts` puts each chapter's own still around the cup on its stage, weighted
       by the journey and masked clear of the cup by `--cup-x` and `--cup-scale`.
     - **#84, depth**: `src/scene/depth.ts` (after load, via `useDepth` in App) writes
       `--look-x/--look-y` from the mouse, or from `deviceorientation` on phones that send it
       without asking (no iOS permission prompt); `src/styles/depth.css` moves each layer by
       `transform` only. Nothing under reduced motion.
     - **#85, sound**: `src/sound/nightSound.ts` is Web Audio from noise and tones (rain, room
       tone, machine hiss, a far tram bell), mixed per page (`mixFor`); `SoundToggle` in the
       nav, off until pressed, the context made inside the press, remembered as
       `umbrista-sound` = `on`, suspended while the tab is hidden. Not heard by me; the owner
       is to judge the levels.
     **Live** (release pull request #87, merge commit `3446ba6`), checked on production: all
     twelve routes answer 200, the served bundle carries the speaker and the depth chunk, and
     no film chunk. Tagged `v1.7.0` at `3446ba6` and published as the latest GitHub release.
   - **v1.7.1, on the owner's word (2026-12-14), pull request #89**: the owner found the night
     sounds too noisy and asked for them removed. `src/sound/`, `SoundToggle` and the
     `.nav-sound` styles are deleted; the Nav keyboard test is back to logo then Menu. The
     scenes and the depth stay.
     **Live** (release pull request #91, merge commit `c4c70f4`), checked on production: all
     twelve routes answer 200, the served bundle has no speaker and still carries the depth
     chunk. Tagged `v1.7.1` at `c4c70f4` and published as the latest GitHub release.
   - **v1.8.0, on the owner's word (2026-12-20), "One night at Umbrista"**: six parts drawn
     from thanor.ai and the sites it gathers, one pull request each. The word behind the cup on
     the landing (#93), the night's clock rail down its right edge (#94), a room for each drink
     on the menu with its recipe card (#95), the snacks under their pendant lamps (#96), the
     story's opening sentence with three small photographs set into it (#97), and the not-found
     page as one lamp left on over the dark street (#98). Left out on purpose: candy colours,
     mascots or 3D, dashboards, particle or cursor effects, typing headlines. No new media.
     **Live** (release pull request #100, merge commit `b3896fa`), checked on production: all
     twelve routes answer 200, and the served bundle carries the clock rail, the drink rooms,
     the snack tickets, the story's inline photographs, the word asides and the lamp left on.
     Tagged `v1.8.0` at `b3896fa` and published as the latest GitHub release.

**Parked from Task 18's preview audits** (Low): the copy passing over the cup as it scrolls
away; a chapter blank until its frames arrive after a long jump on a cold load; and a `noindex`
for the "Not found" page, which answers HTTP 200.

**Parked from Task 19's final review** (Low): Reserve's night choice goes stale once tonight's
last slot (02:45) passes or the night turns at 03:00, leaving no times until the visitor picks
another night; the privacy notice's "never more than two days" for rate-limit rows is not true
for a visitor who returns daily (the row is reset in place, not deleted); a Brew name with an
emoji built with a zero-width joiner goes into the cart but is refused at checkout; and the rate
limits cap records, not database work, so a sustained flood could use up Neon's free compute
(the runbook's Attack Challenge Mode is the lever).

**Browser checks for the owner**, parked from S4 and S5:

- **S5**: the cross-fade on a milk change (the old cup waits for the new one's first frame, at
  most a second), and the cup's size and the soft mask beside the form on a phone and a wide
  screen.
- **S4**: Lighthouse passes on `/menu`; its LCP figure is not in the CI log (the reports are
  written to the runner's disk, not uploaded).
  - The drinks' turn direction and speed. Some clips do not turn at a steady speed (on `umbra` the
    first quarter barely moves, then the handle swings), so with scroll mapped evenly to frames a
    drink may seem to pause, then swing.
  - **M5**: on a short phone the copy can reach over the drink; the turn buttons stay reachable
    (the copy's container lets the pointer through), but a sideways drag that starts on the copy's
    own lines over the drink scrolls nothing and turns nothing. The buttons and arrow keys work.
  - **M6**: the turn assumes each drink's section is about one screen tall. In landscape on a short
    phone (`max-height: 32rem`), or wherever the copy makes a section taller than the screen, and a
    little on phones (`svh` against `innerHeight`), the front-facing moment drifts from the exact
    middle and the turn finishes a little before or after the section leaves. If it shows, compute
    the turn in each section's own pixels instead of in bar units.

`x-real-ip` can be trusted only behind Vercel, whose edge sets it. Anywhere else, the forms' test
server included, a client can send any `x-real-ip` it likes and so pick its own rate-limit key.
The e2e tests do so on purpose; nothing off Vercel may rely on it as a limit.

**Task 17 gates** (the Task 14 review): each must be done before the first deploy.

- (a) **ESM imports.** *Done (pull request #29; proved in CI by `npm run check:functions`; a
  preview deploy will prove it on Vercel itself).* The relative imports in `api/`, `server/` and `shared/` have no file
  extensions, in an ESM package (`"type": "module"`). Vercel's Node runtime will fail with
  `ERR_MODULE_NOT_FOUND`. Add `.js` extensions and `moduleResolution: "nodenext"` for that code,
  and prove it with `vercel build` or a preview deploy. The functions also need `DATABASE_URL` and
  `RATE_LIMIT_SECRET` in Vercel's environment.
- (b) **The nightly job must run.** The job exists (Task 16, `api/cron/nightly.ts`, scheduled in
  `vercel.json`); without it running, deleting idempotency keys and rate-limit rows after 24 hours
  (as the privacy notice promises) depends on traffic, since only each request's sweep does it.
  Before launch: set `CRON_SECRET` in Vercel (without it the job refuses every run, by design) and
  `DEMO_DATABASE_URL`, and confirm one scheduled run in Vercel's cron log (204).
- (c) **The privacy lede.** *Done (Task 18's audit-fixes pull request).* The privacy notice is in
  the present tense ("The forms save what you type…"), with a test that the old wording does not
  return. Its retention lines also now say rows are deleted by the next nightly run, and list the
  reservation code and the sign-up date.
- (d) **The retention lines need the nightly job running** (Task 15 review, M6). A staff session is
  refused after 7 days, but its row is deleted only by a later sign-in's sweep (at most 100 rows) or
  by the nightly job; the same holds for "30 days after their night" and the 24-hour lines. The
  privacy notice's retention (and its sentence that a job deletes them every night) is true only
  once the job runs on Vercel with its cron and `CRON_SECRET` set (with (b)).
- (e) **`noindex` for the staff page in the headers** (review M5). *Done (pull request #29).* The page sets `<meta
  name="robots" content="noindex">` with script only. When `vercel.json` lands, send
  `X-Robots-Tag: noindex` for `/staff` and `/api/staff/*` too.
- (f) **A real sign-in on the preview.** Staff POSTs compare `Origin` with the `Host` header
  (`sameOrigin`); on Vercel the Host is the site's own domain, but sign in, seat a table and sign
  out once on the preview deploy to prove it.

**Task 18 audit follow-ups (Low).** *Task 18b (branch `task/18b-hardening`, pull request #31)
fixed L2, L3, L5, L7, L8 and L10 in code and L9 and L11 in part, in the runbook; what is left of
L9 and L11 is parked below.* The pre-deploy security audit (0 Critical,
0 High, 1 Medium, 11 Low; the full audit notes were local working notes, not committed) found one Medium, M1, the privacy notice's future tense, fixed by gate (c)
above. L1 (a RUNBOOK §4 check that `x-real-ip` cannot be spoofed, plus a comment in
`server/ratelimit.ts`), L4 (RUNBOOK §6, a compromised staff password or device) and L6 (the
notice's wording) are handled as docs and wording in that pull request. The rest are open, with
the audit's suggested fix:

- L2: the public form endpoints do not call `sameOrigin`. *Done (Task 18b):* `action()` answers
  another site's `Origin` with 403 after the method check, before any lookup or claim.
- L3: staff sign-in is limited per network only. *Done (Task 18b):* a second `hit()` keyed by
  `accountKey(email)` (bucket `staff-login-account`, 20 an hour), before bcrypt, unknown addresses
  too; the privacy notice says sign-ins are counted per address as a keyed hash; RUNBOOK §3 says to
  use a generated password.
- L5: nothing checks the functions are not connected as the owner role. *Done (Task 18b):*
  `checkRole` in `server/db.ts`, applied inside `pool(kind)`; the owner's scripts use their own
  `pg.Client` and the tests their own pools with the real roles, so no opt-out exists.
- L7: `MAX_BODY` is enforced on Vercel only with a `Content-Length`. *Done (Task 18b):* without
  a numeric `Content-Length`, `readJson` measures what Vercel handed over and answers 413 above
  the limit.
- L8: a flood of bookings can push real ones off the staff list (200 rows). *Done (Task 18b):* the
  list says `truncated` and the page says "Showing the first 200. More are not shown." Parked: a
  cap on reservations per café night, and paging.
- L9: limiting by IPv6 /64 lets a larger allocation multiply every limit. *Partly done (Task 18b):*
  RUNBOOK §6 says to turn on Vercel Firewall's Attack Challenge Mode under a flood. Parked: a
  coarser second-level `hit()` per /48 on the forms, sign-in and demo.
- L10: the session cookie has no `__Host-` prefix. *Done (Task 18b):* renamed to
  `__Host-umbrista_session`, a deviation from the plan's cookie name recorded under Sessions in
  section 3; the old name is not read.
- L11: previews share production's database and secrets. *Partly done (Task 18b):* RUNBOOK §2
  says to check Git Fork Protection is on and never to authorise a fork's deployment, and sets
  `CRON_SECRET` for Production only. Parked: a Neon branch for Preview.

**The local pass** (also a local working note: headers and CSP on 12 routes, the console, 320 px, 200 % zoom
and the keyboard) found nothing at Medium or above. The preview-only parts of Task 18 Step 1 remain:
a screen reader run, both reduced-motion settings on real scroll, Lighthouse on `/`, `/menu`,
`/visit` and `/brew`, the motion audit, the design critique, and a real sign-in. The signed-out
`/staff` check (no error box) and the rate-limit check are now in RUNBOOK §4.

**The nightly job** (done in Task 16): besides the retention in section 3, it deletes
`public.rate_limits` rows whose `window_start` is more than 24 hours old (each `hit` sweeps at most
100 of them) and `public.idempotency_keys` rows older than 24 hours (each claim sweeps at most
100); the indexes on `window_start`, `created_at`, `night` and `expires_at` serve it.

"Lighthouse budget" is a required check on `main` and `develop` (the owner, 2026-11-27). The one
inline script in `index.html` (the hero poster's preload on `/`) is gone: the build writes the
preload as a plain `<link>` into `index.html` and serves every other route `spa.html` (Task 17), so
the CSP is the Global Constraints' string with no hash and no deviation. With the meshopt decoder
gone, `script-src` needs no `'wasm-unsafe-eval'` either. Still open: the 16 px favicon in a real
browser tab.

## 5. Bring-up on a new machine

`npm ci`, then the scripts in the README. `npm run media` needs the masters in `media-src/` and
`ffmpeg`; the committed derivatives are enough to run the site. The masters are not in Higgsfield
any more (the subscription ended on 2026-12-11): copy them over from the owner's backup.

The database, on a machine that can run Docker (never the owner's PC, which crashes under load):

1. Copy `.env.example` to `.env`; fill in `POSTGRES_PASSWORD`, `MIGRATE_DATABASE_URL` (the
   `postgres` role with that password) and a random `RATE_LIMIT_SECRET`.
2. `docker compose up -d` starts Postgres 17 on 127.0.0.1:5432 with an empty `umbrista` database.
   The `pgdata` volume never travels, so a new machine always starts empty.
3. `npm run migrate` creates the tables and the roles `umbrista_app` and `umbrista_demo`, with no
   passwords. As `postgres`, give each one (`ALTER ROLE umbrista_app PASSWORD '…'`) and put them in
   `DATABASE_URL` and `DEMO_DATABASE_URL`.
4. For the database tests, set `TEST_DATABASE_URL` in the shell (Vitest does not read `.env`) to
   the `postgres` role on localhost, then run `npm test`. Each test file makes and drops its own
   database.

   **The tests reset the roles' passwords.** Roles belong to the whole Postgres server, and the
   harness (`server/test-db.ts`, in `createTestDatabase`) sets `umbrista_app`'s and
   `umbrista_demo`'s passwords to throwaway values of its own. Run the tests against a separate
   Postgres instance (another container on another port), or expect `DATABASE_URL` and
   `DEMO_DATABASE_URL` to stop working after `npm test` until the passwords are set again as in
   step 3.

5. `npm run seed-demo` fills the staff demo's tables with tonight's invented records, as the demo
   role through `DEMO_DATABASE_URL` (starting a demo on the staff page also does it when the demo
   is not current). The nightly job runs on Vercel's cron only, with `CRON_SECRET` (16 characters
   or more) as its Bearer token; locally its database tests run it (`api/cron/nightly.test.ts`).

Staff accounts are created from the command line, as the owner: `npm run create-staff -- --email
<address> --name "<name>"` (it reads `MIGRATE_DATABASE_URL` from `.env` and asks for the password
twice, hidden, at least 12 characters). Run it from PowerShell or Windows Terminal: Git Bash under
mintty does not present a terminal to Node (`stdin.isTTY` is false), so the script refuses to run
there (`winpty npm run create-staff -- ...` also works). There is no sign-up page.

## 6. Owner checkpoints still ahead

1. Each pull request.
2. The launch: the release from `develop` to `main` and the production deploy.

The design, the plan, the brand board and the drink models (the list, then each drink on its own go) were the first four checkpoints; they are approved and
stay open to the owner's review.
