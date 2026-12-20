# Changelog

All notable changes to Umbrista are recorded here. The format follows
[Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and the project uses
[Semantic Versioning](https://semver.org/spec/v2.0.0.html). The first public release is v1.0.0.

## [Unreleased]

## [1.8.0] - 2026-12-20

A minor release: one night at Umbrista. Six touches that tell the night as the visitor moves
through it, from the word behind the cup to the one lamp left on.

### Added

- The word behind the cup, on the landing: each chapter the cup plays through has one huge word
  (Lamp, Pour, Rosetta, Last cup) standing behind the cup, with a small aside in the lamp's
  orange on its edge. The cup covers the word right to its own edge, and the word fades out under
  the headline.
- The night's clock, on the landing: a slim rail down the right edge with each chapter's hour,
  from 18:40 to 01:50. The chapter being read is lit like a lamp, its hour in lamp dots, and
  choosing an hour goes to that chapter. It stays off phones and short windows.
- A room for each drink, on the menu: the drink's name laid huge behind it, its number in
  outline, the page slowly taking on the drink's own night tone as the visitor reaches it, and a
  card with the three numbers of its coffee (grams in, for how long, how hot).
- The night snacks under the lamps, on the menu: each snack stands on the counter under its own
  pendant lamp, hanging from one brass rail. The lamps sway slowly (their light stays steady), and
  pointing at a snack, or reaching it with the keyboard, lifts it and slides out a paper ticket with
  its price.
- Words with pictures, on the story: the page opens with one large sentence, with three small
  photographs (the street at dusk, the crema, the rain on the window) set between its words.

### Changed

- The not-found page: one lamp left on. The hill street at night lies behind it, nearly dark,
  and a single lamp hangs over it, its amber beam bringing up the cobbles where it falls. A line
  says the lamp is still on, and the way back is the bar. Nothing moves and nothing flickers.

## [1.7.1] - 2026-12-14

A patch release: the night sounds are removed.

### Removed

- Night sounds, at the owner's word: the soundscape was too noisy. The speaker button is gone
  from the header, and nothing plays.

## [1.7.0] - 2026-12-12

A minor release: the site is immersive instead of filmic. Full-screen scenes, depth that follows
the visitor, and night sounds replace the film look of 1.6.0.

### Changed

- Full-screen scenes, for a more immersive night. Story plays as three scenes: the street at
  dusk, the rain on the window and the crema, each photograph filling the screen and staying
  there while the part's words scroll up over it. On Visit, the hill street stays behind the
  Night Line's tram and the ways here. On the landing, the cup now stands in a place: the street
  at dusk around it for the pour, the rain for the rosetta, kept clear of the cup itself.
- Depth that follows you. On a computer the scenes shift in layers with the mouse: the
  photographs far back, the big outlined words, the cup, and the beans and props nearest, each
  moving its own distance. On a phone, tilting it does the same where the phone allows. The words
  to read never move, and with reduced motion none of it happens.

### Added

- Night sounds: a speaker in the header turns on a soundscape made in the browser, with no
  audio files: soft rain and the low tone of the room, the espresso machine now and then, and a
  tram bell far down the hill. The mix follows the page, with more rain on Story, the tram nearer
  on Visit and the machine on the menu. It is off until pressed, never plays by itself, remembers
  the choice, and goes quiet while the tab is hidden.

### Removed

- The film look from 1.6.0, at the owner's word: the grain (on a wide screen it covered only part
  of the page, and its edge showed as a line jumping left and right), the vignette, the black cut
  between pages, the headings' focus pull, the lens flares and the landing's letterbox bars. The
  site looks as it did in 1.5.1 while a more immersive treatment is worked out.

## [1.6.0] - 2026-12-12

A minor release: the site is shown like a film.

### Changed

- The site is shown like a film: a fine grain and a vignette over every page, and a cut between
  pages, where the next page opens from black between letterbox bars. Section headings come
  into focus as they arrive. Lens flares cross the landing's chapters and Story's photographs,
  and as the last cup comes in, letterbox bars close in with a closing line. With reduced motion
  the grain stands still and there is no cut.

## [1.5.1] - 2026-12-12

A patch release: every new page opens at its top.

### Fixed

- Every new page opens at its top. Following a link from the footer used to land you at the
  next page's footer; back and forward still return you to where you were.

## [1.5.0] - 2026-12-12

A minor release: a bolder site, with motion on every page, a moving landing and a last-call footer.

### Changed

- The navigation bar is solid, so nothing on the page shows through it.
- The landing's journey moves more: on a wide screen the cup crosses the screen from chapter to
  chapter, a new spot and size each time, with the headline on the other side, and photographs
  (the crema, the street at dusk, the rain on the window, the three small things) and coffee
  beans drift past at different depths as the page scrolls.
- The footer is now a last call on every page: the menu, brewing your own, a table and the list
  as four large rows that step in from alternate sides and fill with the lamp's orange when
  pointed at, then the small print, and the café's name across the whole width, its letters
  dripping down as the page ends. The buttons at the end of the landing moved into it.
- Every page has its own motion now. Story: beans drift down its length, the photographs settle
  as they pass with a word sliding across them, the three people are notes pinned up at angles
  that step in from alternate sides, and the craft is counted up in four large numbers. Visit:
  the address is set large, the Night Line's tram rolls across the whole screen past the
  Lanternas stop, and the ways here are numbered. Journal: each entry numbered large, stepping in
  from alternate sides, with a word down the right edge. Brew: the chosen method stands huge over
  the cup and changes with it. Menu: "After midnight" slides behind the night snacks. Reserve,
  Order ahead and Join: a word standing on its end beside the form. Privacy: a word down the
  right edge. Not found: a lamp swinging over a huge 404. With reduced motion every page keeps
  its finished design and stands still.
- The footer and the landing's drifting props load after the page itself, and each page's code
  starts downloading before the first render, so the first paint comes sooner.

## [1.4.0] - 2026-12-12

A minor release: six page headings drawn the way their pages read.

### Changed

- Six page headings are now drawn the way their pages read, instead of rising letter by letter:
  the menu is a café letterboard whose letters are pressed in, with the night's count beneath; the
  letters of "Brew your own" fill like a cup, espresso and then milk; "Story" is a skyline of
  letters whose windows come on; "Visit" climbs a hill to an orange lamp that lights the S,
  halfway up; "Journal" is written in ink, with a note typed under it after closing; and "Reserve a
  table" is a reserved card that stands up on the table beside a candle. Each plays once as the
  page opens. With reduced motion each shows its finished design, still, and every heading is
  still read as its plain title.

## [1.3.0] - 2026-12-12

A minor release: the landing's lines move the way they read.

### Changed

- Each landing line is now set and moved the way its words read, instead of every headline rising
  the same way. The light goes out and the sign comes on; the lamp warms, the cup settles on its
  saucer and the night stretches out; the milk falls from high and "blooms" opens out through the
  crema; the rosetta's leaves sway in one at a time; the café goes out word by word and the last
  cup drifts in slowly. Chapters 2 to 5 move with the scroll. With reduced motion each line shows
  its finished design, still, and every line is still read as one plain sentence.

## [1.2.0] - 2026-12-12

A minor release: night only, a tighter landing, and type that moves.

### Changed

- The site is night only. The light daytime look and the "See it at night" switch are gone, so the
  header is shorter too.
- The landing's chapters sit closer together: the next headline comes up while the last is still
  on screen, instead of after a screen of empty navy. The cup film runs a little faster for it.
- The chapter numbers (01, 02 and so on) are gone; each chapter keeps its small name.

### Added

- Motion in the type. Each chapter headline on the landing rises into place letter by letter as it
  arrives, with its name rising just ahead and any note or links after it; the hero's lines rise in
  after its title. Every page's main heading rises letter by letter as the page opens. With reduced
  motion everything is simply there.

## [1.1.1] - 2026-12-12

A patch release for the landing by day.

### Fixed

- By day, the light hero no longer meets the night journey below it at a hard line. The top of
  the journey fades from the hero's colour into its navy. At night nothing visible changes.

## [1.1.0] - 2026-12-12

A minor release: the header floats, and the landing's film blends into the night.

### Changed

- The header is a compact bar centred at the top of the screen, a little see-through, instead of
  a band across the page. It slides away while you read down a page and comes back as soon as you
  scroll up. On the landing, the hero now runs up under it to the top of the screen.

### Fixed

- On the landing, the cup film below the hero blends into the night navy. Before, it began with a
  hard top edge under the hero and a visible line on its left.

## [1.0.1] - 2026-12-11

A patch release from the first evening in production.

### Fixed

- The site has a `robots.txt`. Before, the page fallback answered `/robots.txt` with the app's
  HTML, which search engines read as an invalid robots file; it cost every page a few points in
  PageSpeed's SEO audit. It keeps crawlers out of `/api/` only: `/staff` already answers with
  `noindex`, which a crawler can only obey if it may read the page.

### Security

- Lighthouse CI, the tool behind the performance budget in CI, is updated to 0.17. It no longer
  depends on `glob` and `minimatch`, which closes two Dependabot alerts (one moderate, one low).
  Neither package ever reached the site: both were used only by the build tools.

## [1.0.0] - 2026-12-11

The first public release: the whole site, its backend and the staff view, deployed on Vercel with
its database on Neon.

### Added

- Security headers on every page and function, for the first deploy (`vercel.json`): a strict
  Content Security Policy (only the site's own scripts, styles, fonts and connections; no inline
  script or style and no eval), HSTS, `nosniff`, a strict referrer policy, a permissions policy
  that turns off camera, microphone, location, payment and USB, and no framing. The staff page and
  the staff functions also ask search engines not to index them. Scripts, styles, fonts, photographs,
  loops and frames are cached for a day (a year was tried for the hashed files, but Vercel sends
  the same header on a missing file's 404, which a browser would then keep past a rollback); the functions' replies are
  never cached, and a missing file is a plain 404, never the app's page.
- A runbook for the deploy (`docs/RUNBOOK.md`): the Neon and Vercel setup, the secrets by name
  only, the checks on a preview, rollback and data requests.

- The staff demo, at `/staff`: "Try the staff view" opens the same staff view on invented records,
  with no account and no password, for 2 hours. A banner on the demo screen says it is the demo,
  and "Leave the demo" ends it. A demo session reads and changes only the demo's own records,
  through a database role that cannot see a real one, and a real staff session never sees a demo
  record; sending a real record's id from the demo is answered as a record that is not there. The
  demo holds about 8 reservations and 6 orders for tonight, two reservations for the next night and
  5 sign-ups, all invented, with phone numbers in the 555-01xx range and addresses on example.com;
  `npm run seed-demo` resets it. Each visitor may start 20 demos an hour.
- A nightly job, run by Vercel's cron at 04:30 UTC (after closing in winter and summer), that
  re-seeds the demo and deletes what has passed the privacy notice's limits: reservations and orders
  30 nights after their night, ended sessions, and rate-limit rows and repeat-protection keys after
  24 hours. Sign-ups are kept. It runs only with the `CRON_SECRET` Vercel sends, and refuses every
  request when that secret is not set. It never uses the database owner's credentials.
- The privacy notice now says a demo session needs no account, holds no personal data and shows
  only invented records, and that a scheduled job deletes whatever has passed the limits every night.

- Staff sign-in and the staff view, at `/staff`. Staff sign in with an email address and a
  password (no sign-up: the owner adds staff accounts from the command line with
  `npm run create-staff`). Signed in, they see tonight's reservations and orders first, then later
  nights, and the list's sign-ups, newest first, in three tables, and can seat a table or mark an
  order ready or collected; nothing moves backwards, and each change records which staff member
  made it and when. Passwords are kept only as bcrypt hashes; the session is a random code in a
  cookie scripts cannot read, of which the server keeps only a hash, for 7 days. A wrong password
  and an unknown email get the same answer after the same work, and 10 sign-in attempts per
  visitor in 15 minutes is the most allowed. After a change, focus stays in the row and the change
  is announced to screen readers; each list has a Refresh button, and a change someone else already
  made loads the list again. The page is not indexed by search engines.
- The privacy notice now says what a staff account holds (a name, an email address and a bcrypt
  hash of the password) and that a staff action records which staff member changed a status and
  when, kept as long as the reservation or order.
- Reserve, Order ahead and Join the list now work, through the site's own functions. Reserve takes
  a night (tonight or up to 30 nights ahead), an arrival time while the café is open that night, the
  party (up to 8), a name and a phone number, and confirms with a code such as `UMB-7KQ2XD`. Order
  ahead sends the cart from the menu and Brew-your-own with a pickup time tonight, a name and a phone
  number; the server prices every line itself and confirms with a code, the pickup time and its own
  total, and only then is the cart emptied. Join the list takes an email address only and answers
  the same for a new address and a known one; no email is ever sent. Every time is café time, and
  01:30 still belongs to the night before. Sending twice, or again after a lost reply, makes one
  booking or one order; a failure keeps everything typed, marks what to fix and shows an error that
  stays until it is closed. Each confirmation says the café is invented and nothing will happen.
  Rate limits per visitor: 5 reservations, 10 orders and 5 sign-ups an hour.
- The privacy notice now names repeat protection (a random key, the reply and a keyed hash of what
  was sent, never the details, kept 24 hours).
- The backend's foundation, not yet serving any page: the database's tables for reservations,
  orders, sign-ups, staff, sessions and rate limits, and a separate demo dataset that the staff
  demo's database role is confined to (the real data's role cannot see it either); versioned
  schema changes applied in order, once each; checks on what the forms will send (a phone number
  for reservations and orders, an email address for the list, nothing unknown, nothing too long);
  order and reservation codes such as `UMB-7KQ2XD`, without look-alike characters; error replies
  that never show anything from inside the server; and per-visitor rate limits that store only a
  keyed hash of the network address, deleted after 24 hours. A local Postgres 17 for development,
  and one in CI, where the database tests run.
- Story: why a coffee bar in Calvessa opens at dusk and closes at three, the three people behind
  the counter (invented, like the café, and the page says so), and the craft, between the street
  at dusk and the crema running the full width, their edges fading into the night.
- Visit: the address as text; tonight's hours in café time, on the café's own clock (when it opens
  and closes, or, once open, since when and until when); a map of the streets around the café (the harbour,
  the ferry quay, the steps, the Night Line tram and the café under its lamp), drawn in the page in
  the theme's colours with no tiles or requests, every label clear of the others and readable on a
  phone, and described in text down to the last turn to the door; and how to get there by
  tram, on foot, by car and step-free. The Lighthouse budget now holds `/visit` to the same limits
  as `/` and `/menu`.
- Journal: four short posts from the weeks before opening, newest first, each with its date and a
  page of its own, titled with the post's name. An address that is no post shows the not-found
  page, titled "Not found".
- Privacy: the full notice. It says first that this is a portfolio project for an invented café
  with nothing for sale, then what will be stored once the forms are live (reservations and orders
  with a phone number, sign-ups, staff and demo sessions, and rate limits as a keyed hash of the
  network address, never the address), the cart in session storage, where (Neon and Vercel, with
  Vercel's own short-lived request logs, nothing to any other third party), for how long
  (reservations and orders 30 days after their night, sign-ups until a deletion request, staff
  sessions 7 days, demo sessions 2 hours, rate limits 24 hours), that there are no analytics or
  trackers, and how to ask for data through a GitHub issue without putting personal details in it.
- Brew your own: a plain form to choose the beans (Harbour, Sidamo, Decaf), the roast (light,
  medium, dark), how it is pulled (ristretto, espresso, lungo, long black) and the milk (none, a
  spot of foam, whole or oat), and to name the drink if you like. Beside it, the hero cup fills
  with the drink, still in photographs of real coffee: the crema without milk, the milk blooming
  through it for a spot of foam, a rosetta for poured milk, its crema a pale golden hazel for a
  light roast and a deep brown for a dark one, the level set by the pull and the milk. The cup
  sits straight on the page, with no box around it. Each change eases in over 0.6 seconds, at once
  under reduced motion. A description of the cup and its total, on a line of its own, are said
  together to screen readers as they change; each option shows what it adds to the price. Every
  drink is priced between 2.80 and 4.80 crowns. "Add to order" puts it in the cart
  as a line of its own, the same drink twice counting as two. The 3D starts on the visitor's first
  intent, over the cup's still, and the page works fully without it.
- The menu. At the top, the counter: every drink standing in a row under the lamp, in 3D, slid
  along with a swipe, a trackpad or a mouse drag, and chosen with the arrow keys, Home and End;
  Enter or a tap goes to that drink. Then the bar, one drink per screen: each rises into view,
  turns with the scroll and settles under the lamp, with its name and price rising in kinetic type,
  its notes, "Add to order", and "Turn left" and "Turn right". Then the night snacks, each with its
  photograph. Prices are in
  crowns, with the key at the top. Only the drink on screen and its neighbours load their full
  models, and only once the visitor settles on a drink; the counter draws the light ones (Last Tram
  as a light cup). The drinks are seen from a little above, so the coffee's surface shows, in a warm
  light kept for the menu. Until the 3D has drawn, and for good under reduced
  motion or without WebGL, every drink is its photograph, and the whole menu reads and orders as
  plain text.
- The order-ahead cart: add from the menu, the same drink twice counts as two, quantities from 1 to
  20, kept for the visit in the tab's session storage (the Privacy page says so).
- The Lighthouse budget now holds `/menu` to the same limits as `/`.

- The landing's whole scroll journey, in the order the owner chose: the craft (the crema and its
  steam, full screen) as the first screen, with "We open when the light goes." rising letter by
  letter over it, the opening time and the ways to reserve a table or see the menu; then the cup
  under the lamp, the pour, the rosetta and the last cup, which ends with the menu, brewing your
  own, reserving a table and joining the list. Every chapter's film fills the screen edge to edge.
- `npm run models` compresses the 3D models (meshopt geometry, WebP textures; the cup is 0.82 MB),
  and `npm run cup-still` renders the cup's still from the model.
- The eight menu drinks as web 3D models, each in two versions: a full model for the bar (0.71 to
  1.39 MB) and a light one for the counter, where all eight show at once (0.30 to 0.39 MB, 512 px
  textures, simplified geometry). `npm run models` builds them one at a time on one image thread, and
  takes model names to build only some.
- A Lighthouse budget for the landing on a phone profile, a required check on `main` and
  `develop`: performance at least 90, the largest image painted within 2.5 seconds, layout shift
  below 0.05, median of five runs.

### Changed

- Hardening before launch, from the security audit. The session cookie is now
  `__Host-umbrista_session`, so no subdomain can set one; anyone signed in before signs in again.
  The reservation, order and sign-up forms refuse a request sent from another site's page. Staff
  sign-in is also limited to 20 tries an hour per email address, from anywhere, counted by a keyed
  hash of the address (the privacy notice says so). A request body is held to the size limit even
  when it arrives without a length. The functions refuse to serve when connected to the database as
  any role but their own. The staff lists say "Showing the first 200. More are not shown." when
  there are more. The runbook adds Git Fork Protection, `CRON_SECRET` for production only, and
  Vercel's Attack Challenge Mode for a flood.
- The landing hero's image is preloaded by a plain link in the page instead of a small inline
  script, so the Content Security Policy needs no exception; every other page is served without it.
- The forms check their fields without compiling code at run time, which the Content Security
  Policy refuses.

- The demo's database role may now change only a demo record's status and who changed it and when
  (migration 0006); it could change any column of the demo tables before. It also can no longer run
  anything in the real schema, and the site's own role can no longer delete a sign-up or an order
  line (no part of the site ever did; an order's lines still go with the order).
- On the staff page, focus moves to the new view after signing in or out and after starting or
  leaving the demo, instead of being lost with the button that was pressed.
- Brew-your-own's cup is now a product film of the cup, turned by hand: a sideways drag, the arrow
  keys, or "Turn your cup left" and "Turn your cup right". It shows the chosen milk: the espresso's
  crema with no milk, a spot of foam blooming through it, or a rosetta for whole or oat milk. The
  beans, the roast and the method change the description and the price, not the picture. A new milk
  fades the old cup into the new one at the same angle; with reduced motion the cup is a still,
  stepped by its buttons, and a new milk swaps it at once. Its first frame paints with the page and
  the rest load only after the visitor's first intent. The description and the price are unchanged,
  and the page no longer loads any 3D.

- The menu's drinks now turn as product films played frame by frame. In the bar, each drink turns
  once round as its screen scrolls past, to the right as the visitor scrolls down, facing the
  visitor as the approved still when it is in the middle of the screen, and turns by hand
  with a sideways drag, the arrow keys, or its own "Turn left" and "Turn right" buttons, all the way
  round and on past where it started. Only the drink on screen and the ones either side of it load
  their frames; every other drink shows the first frame of its turn, the approved still, and nothing
  of the drinks loads before the visitor's first intent. A drink keeps a turn given by hand when the
  visitor scrolls away and back, and keeps its buttons while keyboard focus is on them. The counter shows each drink as that first
  frame and still works by keyboard. With reduced motion every drink is its still, turned a step at a
  time only by its buttons, and nothing follows the scroll. The menu's live 3D bar and counter are
  gone, and the menu no longer loads any 3D.

- The landing's second to fifth chapters now play one product film frame by frame as the visitor
  scrolls: the house espresso under the lamp, the milk pouring in and blooming into a rosetta, and
  the last cup, half drunk. Chapters 3 and 4 are now "The pour" and "The rosetta", in new words. The
  film is pinned for the whole of the four chapters, from its first frame to its last, on its own
  night navy in both themes, behind the chapters' headlines, which sit low and left over a scrim
  and stay text. On a wide screen the cup stands right of centre, clear of the headlines; on a
  screen held upright the whole film shows at its own shape, full width, its edges fading into the
  navy. Nothing of it loads with the page: after the visitor's first intent its first frame appears,
  then the rest load nearest first, and a fast scroll shows the nearest frame that has arrived,
  never a blank. With reduced motion, or if the scroll choreography cannot load, each chapter shows
  the film's frame for its middle beside its headline, and nothing moves. The live 3D cup and its
  controls, the street at dusk and the window photograph leave the landing (the street and the
  window stay on Visit and Story); the craft film at the top is unchanged.

- The first screen loads alone: the hero's poster is preloaded from the HTML, the fonts every page
  needs arrive with the first script, and the film follows once the page has loaded (never when the
  visitor saves data). No WebGL, no three.js, no scroll choreography and no picture below the first
  screen until the visitor moves the pointer, touches, presses a key or scrolls, or the loaded page
  has been quiet for five seconds. Each canvas fades in over its still only once its scene has
  drawn. Shaders compile without freezing the first frame where the browser allows it.
- Media and 3D foundation: responsive `Picture` stills (AVIF with WebP fallback), a `VideoLoop` that
  plays only while on screen and is just its poster under reduced motion, and a `SceneHost` that
  loads the 3D canvas after first paint and falls back to the photograph without WebGL or when the
  context is lost. Quality tiers set the canvas pixel ratio from the device. `npm run media` builds
  the committed web derivatives from local masters.
- Repository foundation: design, plan, governance documents, licence and GitHub templates.
- The Umbrista brand: the logo (a cup with a long shadow), the favicon and app icons, the link
  preview image, the web manifest, the night and day colours, and the two self-hosted fonts.
- The site shell: a skip link, the navigation (a menu button on small screens), the footer with the
  design-project note, and a page for every route, each loaded on demand. Focus moves to the new page's
  heading after in-app navigation, and the page title follows the route.
- The interface kit: buttons, form fields with hints and errors, and toast messages, plus smooth
  scrolling that stays off when reduced motion is on.
- Two clocks. The page follows the visitor's own dusk, estimated from their time zone with no
  location prompt, and a "See it at night" button overrides it. The café's hours follow Calvessa:
  open from its computed sunset until 03:00 café time, shown as "Opens tonight at ..." or "Open now,
  until 03:00" on the landing and Visit pages.

### Removed

- The real-time 3D, now that the landing, the menu and Brew-your-own all play product films: the
  three.js and React Three Fiber code (the 3D host, the hero cup, the living background, the 3D
  drinks and their controls), the libraries themselves, the compressed 3D models, the cup's
  rendered still, the drinks' stills and the coffee-surface textures, with `npm run models` and
  `npm run cup-still`. The site no longer creates a WebGL context anywhere. The masters are kept
  outside the repository.

### Fixed

- The privacy notice now says plainly that the forms save what you type, instead of promising it
  for "once the forms are live". It also lists the reservation code and the sign-up date, and says
  that rate limits, repeat protection and expired sessions are deleted by the next nightly run
  (never more than two days). The retention windows themselves did not change.
- The site builds on Node 24 on Vercel, as it does locally and in CI (`engines` is `24.x`; the
  open-ended `>=24` let Vercel pick a newer major).
- The runbook sets the database roles' passwords the way Neon accepts (Neon refuses psql's
  pre-hashed `\password`), and covers the Vercel project's framework, Node version and region.
- A tab left open across a deploy or a rollback no longer goes blank when it moves to another
  page: it reloads once to fetch the current site, and if the page still cannot load, only the
  page area says so, with a reload button, while the navigation and footer stay.
- An end-to-end test no longer races the hero film against the browser's first idle moment.
- The runbook gains a preview check that the rate limits cannot be dodged with a made-up
  `x-real-ip`, a signed-out `/staff` check, and the steps for a compromised staff password or
  device.

[Unreleased]: https://github.com/rehrabbi/umbrista/compare/v1.8.0...HEAD
[1.8.0]: https://github.com/rehrabbi/umbrista/compare/v1.7.1...v1.8.0
[1.7.1]: https://github.com/rehrabbi/umbrista/compare/v1.7.0...v1.7.1
[1.7.0]: https://github.com/rehrabbi/umbrista/compare/v1.6.0...v1.7.0
[1.6.0]: https://github.com/rehrabbi/umbrista/compare/v1.5.1...v1.6.0
[1.5.1]: https://github.com/rehrabbi/umbrista/compare/v1.5.0...v1.5.1
[1.5.0]: https://github.com/rehrabbi/umbrista/compare/v1.4.0...v1.5.0
[1.4.0]: https://github.com/rehrabbi/umbrista/compare/v1.3.0...v1.4.0
[1.3.0]: https://github.com/rehrabbi/umbrista/compare/v1.2.0...v1.3.0
[1.2.0]: https://github.com/rehrabbi/umbrista/compare/v1.1.1...v1.2.0
[1.1.1]: https://github.com/rehrabbi/umbrista/compare/v1.1.0...v1.1.1
[1.1.0]: https://github.com/rehrabbi/umbrista/compare/v1.0.1...v1.1.0
[1.0.1]: https://github.com/rehrabbi/umbrista/compare/v1.0.0...v1.0.1
[1.0.0]: https://github.com/rehrabbi/umbrista/releases/tag/v1.0.0
