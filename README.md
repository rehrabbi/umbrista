# Umbrista

An invented night café and its website, built as a portfolio piece.

The name joins *umbra* (shadow) and *barista*: the barista of the shadows. Umbrista is a night
coffee bar that opens at dusk in a fictional city, for the people who come alive when the city
goes quiet: rain on glass, moonlight, steam glowing under warm lamps.

The site sets out to show three things at once:

- **Craft.** A cinematic, interactive site: a scroll journey through the café's night, with the
  hero cup and every drink filmed turning and played frame by frame as the visitor scrolls or
  drags, and a brew-your-own configurator.
- **Engineering.** Fast, accessible and secure, with a real backend, tests and a professionally
  run repository.
- **Originality.** Nothing that looks generated, templated or like every other coffee site.

## Status

**Version 1.0.0**, live at [umbrista.vercel.app](https://umbrista.vercel.app). The whole site is
built: the landing's scroll journey, the menu with its order-ahead cart, Brew-your-own, Story,
Visit, the Journal, the privacy notice, the three forms (reserve a table, order ahead, join the
list), staff sign-in with tonight's reservations, orders and sign-ups, a staff demo anyone can try
without an account, and a nightly job that resets the demo and deletes expired data. Every pull
request passes the required checks: build, lint and types, unit tests, end to end, a Lighthouse budget,
CodeQL, dependency audit and a secrets scan. Before release the previews passed the deploy checks
in the [runbook](docs/RUNBOOK.md) and the launch audits (accessibility, motion, console and CSP, and
a live security pass). What changed in each release is in the [changelog](CHANGELOG.md); where
things stand and what comes next is in [`docs/PROJECT-STATE.md`](docs/PROJECT-STATE.md).

## Screenshots

| Night, the visitor's own dusk | Day |
| --- | --- |
| ![The landing at night: a close-up of a cup of crema and the line "We open when the light goes."](docs/images/landing-desktop-night.jpg) | ![The same landing by day, in the light palette](docs/images/landing-desktop-day.jpg) |

![The menu: Last Tram, a double espresso, with its price and an "Add to order" button beside the cup](docs/images/menu-desktop-night.jpg)

| Landing on a phone | Brew your own on a phone |
| --- | --- |
| <img src="docs/images/landing-phone-night.jpg" width="300" alt="The landing on a phone at night"> | <img src="docs/images/brew-phone-night.jpg" width="300" alt="Brew your own on a phone: the cup above the first choice, the beans"> |

![The staff demo: invented reservations for tonight, one already seated, the rest with a Seat button](docs/images/staff-demo-desktop.jpg)

The staff view, in its demo: anyone can try it on invented records, which reset every night.

The page follows the visitor's clock: it is night from their sunset until 06:00, and "See it at
night" forces the night look at any hour.

## Brand

The logo is a small cup throwing a long shadow, the *umbra* in the name. The palette is a deep
navy night with one warm signal colour, the lamp's amber; by day the page turns light and the
amber deepens to keep its contrast. The display face is Big Shoulders Display, set in capitals.
Everything is in [`docs/brand.md`](docs/brand.md), and a test checks the design tokens against it,
contrast included.

## Architecture

```
src/       the single-page app (React, React Router): pages, the scroll journey, the films, the forms
api/       Vercel functions, one file per route: reservations, orders, subscribers, staff/*, cron/nightly
server/    what the functions share: database pools, sessions, rate limits, idempotency, replies
shared/    code both sides use: booking rules, café hours and time, codes, the brew's prices
db/        SQL migrations, applied in order by npm run migrate
e2e/       Playwright tests, run against the built site with vercel.json's headers
scripts/   media and frame cutting, migrations, the demo seed, the staff account tool, a local server
```

The browser only ever talks to its own origin: pages and assets are static files on Vercel, and
`/api/*` are Node functions that reach Neon Postgres through two roles, one for real records and
one that can see only the demo's. Staff sessions live in the database behind an HttpOnly
`__Host-` cookie. Every reply carries the security headers and a strict Content Security Policy
from `vercel.json`.

## Running it

You need Node 24 (see [`.nvmrc`](.nvmrc)).

```bash
npm ci                            # install exactly what package-lock.json says
npm run dev                       # development server with hot reload
npm run build                     # type check, then build to dist/
node scripts/serve-with-headers.mjs # serve the built site as Vercel will, with vercel.json's headers and CSP
npm run preview                   # serve the built site with Vite (no headers; every route gets the landing's preload)
npm test                          # unit tests (Vitest)
npm run lint                      # oxlint
npm run media                     # rebuild public/media/ and src/media/manifest.ts from the local masters (needs ffmpeg)
npm run frames -- --only <id>     # cut one product film from media-src/sequences/ into public/sequences/ (needs ffmpeg)
npm run typecheck                 # tsc -b
npm run check:functions           # compile api/ and import every function as Vercel's Node runtime does
npx playwright install chromium   # once, then:
npm run e2e                       # end-to-end smoke test (Playwright)
npm run build && npx lhci autorun # Lighthouse budget on /, /menu and /visit (mobile): performance, LCP and CLS
```

The backend needs Postgres 17. `docker compose up -d` starts one on 127.0.0.1, with the settings
from `.env` (copy [`.env.example`](.env.example)); `npm run migrate` applies the schema in
`db/migrations/` as the owner role, and `npm run create-staff -- --email <address> --name "<name>"`
adds a staff account (it asks for the password, hidden). `npm run seed-demo` resets the staff demo's
invented records (as the demo's role, through `DEMO_DATABASE_URL`). The database tests run when `TEST_DATABASE_URL` points at a
local Postgres and skip, saying so, when it is unset. The full bring-up, roles and passwords
included, is in [`docs/PROJECT-STATE.md`](docs/PROJECT-STATE.md), section 5.

## Tests

- **Unit and integration** (Vitest, Testing Library): the pages and components, the scroll and
  film logic, the booking and time rules, and the functions against a real Postgres when
  `TEST_DATABASE_URL` is set.
- **End to end** (Playwright): the landing's media, the menu, the forms and the staff view, run on
  the built site under its real headers and CSP, with the functions mounted.
- **Lighthouse budget** on `/`, `/menu` and `/visit` (mobile): performance, LCP and CLS.
- **Security**: CodeQL, `npm audit` and gitleaks on every pull request.

## Deploying

The site deploys to Vercel (Hobby plan) with its database on Neon (free plan). `vercel.json` holds
the security headers, the Content Security Policy, the page rewrites and the nightly cron; the
functions in `api/` read `DATABASE_URL`, `DEMO_DATABASE_URL`, `RATE_LIMIT_SECRET` and `CRON_SECRET`
from Vercel's environment. Setting up the accounts, the first deploy, the checks on a preview,
rollback and data requests are in the [runbook](docs/RUNBOOK.md).

## Media

The photoreal stills and the steam loop are generated from Umbrista's own briefs. Only web derivatives
are committed, in `public/media/` (AVIF and WebP stills at four widths, a WebM and MP4 loop with a
poster) and described by the generated `src/media/manifest.ts`. The full-size masters are not in the
repository: keep local copies in `media-src/` (git-ignored) and run `npm run media` to rebuild the
derivatives. It needs `ffmpeg` on your PATH, skips files that already exist, and rebuilds everything
with `npm run media -- --force`. The output is deterministic, so a rebuild leaves `git status` clean.
The night snacks have stills too, from their studio masters in `media-src/snacks/` (AVIF and WebP
at 640 and 1280 px); every encode runs on one thread.

The hero cup, the menu's drinks and Brew-your-own's cups are films, played frame by frame by
scroll and drag on a canvas. Their masters stay in `media-src/sequences/`, and `npm run frames`
cuts each into numbered WebP frames at two sizes (`public/sequences/<id>/d/` for desktops, `m/` for
phones) and writes `src/sequence/manifest.ts`. Run it one film at a time (`npm run frames -- --only
lantern`); like `npm run media` it needs `ffmpeg`, runs on one thread and gives the same bytes on a
re-cut.

## Stack

- Vite, React and TypeScript, with React Router.
- Product films played frame by frame on a 2D canvas (the plan's three.js scenes were replaced
  by them; see the [scroll-played sequences design](docs/specs/2026-12-01-scroll-video-products-design.md)).
- GSAP ScrollTrigger and Lenis for scroll choreography; Motion for interface motion.
- Vercel serverless functions in TypeScript in front of Neon Postgres.
- Vitest, Testing Library and Playwright for tests; GitHub Actions for CI.

The reasoning is recorded in [ADR 0001](docs/adr/0001-stack-and-3d-approach.md).

## A design project, not a real café

Umbrista is fictional: there is no café, no coffee and no delivery. The forms (reserve a table,
order ahead, join the list) save real data so the backend is real, but nobody will serve you, and
the site says so on every page and in every confirmation. There are no payments, no analytics and
no trackers.

## Project documents

- [Design](docs/specs/2026-11-26-umbrista-design.md): what is being built and why.
- [Plan](docs/plans/2026-11-26-umbrista.md): the tasks, in order.
- [Ways of working](docs/WAYS-OF-WORKING.md): the working agreement and branch model.
- [Project state](docs/PROJECT-STATE.md): where things stand and the exact next step.
- [Runbook](docs/RUNBOOK.md): deploying, checking a preview, rolling back, data requests.
- [Contributing](CONTRIBUTING.md), [Security](SECURITY.md), [Code of conduct](CODE_OF_CONDUCT.md)
  and the [Changelog](CHANGELOG.md).

## Licence

[MIT](LICENSE), copyright 2026 Jireh Rabbi R. Bernardo.
