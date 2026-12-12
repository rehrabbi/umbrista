# Umbrista brand

The brand as the owner approved it on the brand board (`docs/brand/board.html`) on 2026-11-26. The
board and the notes in `docs/brand/explorations/` keep the options that were not chosen, and why.
These values are the source for the design tokens in `src/styles/tokens.css`; a test compares the
two and computes the contrast of every pair.

## Logo: A, "Long shadow"

A small cup, seen from the side, throws a shadow far longer than itself, as only low light does: at
dusk, or under a lamp set near the table. The shadow is the *umbra* in the name, and the low light
is the hour the bar opens. The crema on top is the one warm spot, catching the lamp.

- Drawings: `docs/brand/board/logo-a-on-dark.svg`, `logo-a-on-light.svg`, and the simplified
  16 px versions `logo-a-16-on-dark.svg`, `logo-a-16-on-light.svg` (no handle; a solid bowl with a
  crema cap over a thick shadow bar).
- Wordmark: UMBRISTA in capitals, set in the display face below (Big Shoulders Display 800,
  tracked 0.05em) and converted to outlines, so it looks the same with or without the font. The
  outlines are generated into `src/brand/wordmark-path.ts` by `npm run wordmark`.
- Final files, in the approved palette on their own background: `docs/brand/logo-a-mark-on-dark.svg`,
  `logo-a-mark-on-light.svg`, `logo-a-lockup-on-dark.svg`, `logo-a-lockup-on-light.svg`, and the 16 px
  drawing as `logo-a-16-on-dark.svg` and `logo-a-16-on-light.svg`. On light, the crema cap takes the
  day signal colour (`#965000`), not the board's `#C46A0C`, so every colour is in the palette.
- One drawing in code: `src/brand/geometry.ts` holds the full and 16 px drawings and the colours,
  `Logo` (mark, wordmark, lockup) draws from it and follows the theme tokens, and
  `npm run icons` writes the files below from it.
- Icons, from the same data: `public/favicon.svg` (the 16 px drawing, light or dark by the browser's
  scheme), `favicon.ico` (16 and 32 px with the 16 px drawing, 48 px with the full one),
  `favicon-32.png`, `apple-touch-icon.png` (180, opaque), `icon-192.png`, `icon-512.png`,
  `og-image.png` (1200x630) and `site.webmanifest`.
- The 16 px favicon still needs its check in a real browser tab: it is the quietest of the three
  directions at that size. At 16 px the crema cap falls between pixel rows, so its top edge is soft.
- The scene reuses the motif: cups in the 3D scene cast the same long, low shadow.

## Palette: 1, "Sodium"

Navy ink and the orange of a sodium street lamp. One warm signal colour against the night; crema
only for small details. The day set was an overcast late afternoon, lamps not yet lit. **It is
retired (owner decision 2026-12-12): the site is night only.** The Day column below is kept as the
record of it; nothing uses it.

| Role | Night | Day |
|---|---|---|
| Background | Ink `#0D1524` | Overcast `#DCE3EC` |
| Surface | Dusk `#15203A` | Paper `#EEF2F6` |
| Text | Glass `#E4E8EF` | Ink `#0D1524` |
| Quiet text | Rain `#97A3B8` | Slate `#46536A` |
| Signal (actions, "open now") | Sodium `#F4A13A` | Unlit sodium `#965000` |
| Label on signal | `#0D1524` | `#EEF2F6` |
| Crema (details only) | `#D3B48C` | `#7E6040` |
| Shadow (logo, scene) | `#5B6F93` | `#7D8AA2` |

Computed contrast (WCAG relative luminance):

| Pair | Night | Day |
|---|---|---|
| Text on background | 14.86 | 14.13 |
| Quiet text on background | 7.17 | 6.00 |
| Text on surface | 13.15 | 16.23 |
| Quiet text on surface | 6.35 | 6.90 |
| Signal on background | 8.70 | 4.72 |
| Signal on surface | 7.70 | 5.42 |
| Label on signal | 8.70 | 5.42 |
| Crema on background | 9.29 | 4.47 (large text and details only) |

Rule: crema is never body text. The day signal is a dark amber that can drift towards brown on a
warm background, so it is used on the cool day greys only.

## Type: 1, "Signage"

- Display: **Big Shoulders Display**, variable 100 to 900, `@fontsource/big-shoulders-display`
  (OFL-1.1). Condensed, from a city's signage; set in capitals for headlines and kinetic type.
- Text: **Atkinson Hyperlegible Next**, variable 200 to 800, with italic,
  `@fontsource/atkinson-hyperlegible-next` (OFL-1.1). Built so that easily
  confused letters never are.
- Both are self-hosted through Fontsource; no font is loaded from another origin. Only the latin
  files in use are imported (`src/styles/fonts.ts`): display 800; text 400, 400 italic and 700.

## City: 1, "Calvessa"

A hill port on the Atlantic where the fog rolls in every evening and the trams run all night.
Invented; no real place by that name was found (checked 2026-11-26).

- Café address: Rua das Lanternas 14 (Lantern Street), Calvessa.
- Coordinates for the sunset calculation: 38.81° N, 9.47° W.
- Time zone: `Europe/Lisbon`.
- Hours: open at Calvessa's sunset (17:19 in December, 21:06 in June), close at 03:00 café time.

## Prices

An invented currency, the **crown**, written as a word and never as a symbol, so no price can be
mistaken for a real offer and screen readers say it plainly.

- Menu: the number only, two decimals, tabular figures: `4.60`.
- Totals and confirmations: number and word: `19.10 crowns`.
- At the top of the menu: "Prices in crowns, the money of Calvessa. Nothing here is for sale."
- Prices step in tenths; no `.99` endings.

## Voice

Quiet, warm, a little poetic, never cute. Short sentences. Night-owl humour only in small places:
the 404, empty states, the loading line.

- Say what happens: "Reserve a table" leads to "Your table is held".
- Times are always 24-hour and always labelled café time.
- No exclamation marks and no coffee puns.
- Errors say what went wrong and how to fix it, in plain words.

Approved samples: hero "We open when the light goes." with "A coffee bar in Calvessa, lit from dusk
until three."; 404 "Nothing down here but the dark." with the link "Back to the bar"; confirmation
"Your table is held." followed by the design-project note.

## Motion

- **Like light, not like rubber.** Things fade up and settle the way a lamp warms. No bounces, no
  springs. Scene changes take 0.6 to 1.2 seconds; interface responses 160 to 240 milliseconds.
- **One moment at a time.** A chapter has one moving idea. Everything else holds still.
- **Still is complete.** With reduced motion on, the site becomes still chapters with gentle fades,
  and nobody loses information.

## Generated assets

Every generated asset is listed here, and each one was made only after the owner's go. The full-size
masters were kept in Higgsfield under the job IDs below; only web derivatives are committed. The
Higgsfield subscription ended on 2026-12-11, so the job IDs are a record, not a way back to the
files: the masters now exist only in the owner's local `media-src/` and `.superpowers/lookdev/`
(git-ignored) and their backups. Nothing more will be generated.

| Asset | Used for | Model | Job | Date |
|---|---|---|---|---|
| Calvessa street at dusk: a fogged hill street with tram rails, one café window lit | Landing chapter 1, Visit | Nano Banana 2, 4K still | `f952dd58` | 2026-11-26 |
| The cup in the rain-streaked window, under one sodium pendant | The window chapter | Nano Banana 2, 4K still | `4ab908a6` | 2026-11-26 |
| Crema macro with backlit steam | Poster for "The craft" | Nano Banana 2, 4K still | `ddba398f` | 2026-11-26 |
| Steam loop: six silent seconds, locked camera, first frame equals last | "The craft" | Seedance 2.5, 1080p (draft `560af24b` first) | `bf93d379` | 2026-11-26 |
| Studio cup and saucer on navy | Reference for the cup model | Nano Banana 2, 4K still | `b22ab85d` | 2026-11-26 |
| The cup and saucer as a 3D model, PBR textures, about 30,000 triangles | Hero cup, Brew-your-own; retired in S6 | Meshy image to 3D, from a 1024 px copy of the studio still | `404fdaa5` | 2026-11-26 |
| Fog Line, a cortado in a ribbed glass, as a 3D model | The 3D menu (bar and counter); retired in S6 | Meshy image to 3D, from its studio still (Nano Banana 2, 4K, `4e47911f`) | `b7778784` | 2026-11-26 |
| Lantern, a flat white with a rosetta in a wide ceramic cup, as a 3D model | The 3D menu (bar and counter); retired in S6 | Meshy image to 3D, from its studio still (Nano Banana 2, 4K, `acc984ef`) | `e412534b` | 2026-11-26 |
| Sodium, a honey and orange-zest latte in a glass mug, as a 3D model | The 3D menu (bar and counter); retired in S6 | Meshy image to 3D, from its studio still (Nano Banana 2, 4K, `9725fba7`) | `a5574b1f` | 2026-11-26 |
| Night Ferry, a cold brew on an ice block in a tumbler, as a 3D model | The 3D menu (bar and counter); retired in S6 | Meshy image to 3D, from its studio still (Nano Banana 2, 4K, `3bbd818e`) | `323d60e2` | 2026-11-26 |
| Low Tide, an espresso tonic in a highball, as a 3D model | The 3D menu (bar and counter); retired in S6 | Meshy image to 3D, from its studio still (Nano Banana 2, 4K, `0b9ff5c5`) | `3592da41` | 2026-11-26 |
| Umbra, a dark mocha in a matte charcoal cup, as a 3D model | The 3D menu (bar and counter); retired in S6 | Meshy image to 3D, from its studio still (Nano Banana 2, 4K, `601704a2`) | `f24c4c58` | 2026-11-26 |
| Wet Cobble, an iced latte with a swirl in a tall glass, as a 3D model | The 3D menu (bar and counter); retired in S6 | Meshy image to 3D, from its studio still (Nano Banana 2, 4K, `cc923592`) | `a91a8a2c` | 2026-11-26 |
| Three O'Clock, an affogato in a ceramic bowl, as a 3D model | The 3D menu (bar and counter); retired in S6 | Meshy image to 3D, from its studio still (Nano Banana 2, 4K, `b24bd4ac`) | `7f2c3835` | 2026-11-26 |
| Three O'Clock in a glass bowl, still and 3D model | Not used: the model came out an opaque ceramic, so the owner had it remade in ceramic | Nano Banana 2, 4K still (`6cf76b9e`); Meshy image to 3D | `495a93b2` | 2026-11-26 |
| Coffee surface 1, from above: the espresso's crema | The cup's coffee surface (the cup chapter); retired in S6 | Nano Banana 2, 4K still | `aee4a370` | 2026-11-27 |
| Coffee surface 2, from above: the milk blooming up through the crema | The cup's coffee surface (dusk on the street); retired in S6 | Nano Banana 2, 4K still | `5db64658` | 2026-11-27 |
| Coffee surface 3, from above: a wide rosetta with a foam "lamp cord" and a round dot | The cup's coffee surface (the window, and aged for the last cup); retired in S6 | Nano Banana 2, 4K still | `8389ae19` | 2026-11-27 |
| Coffee surface 4, from above: the last cup | Not used: the owner chose to age surface 3 live instead | Nano Banana 2, 4K still | `6fc56cef` | 2026-11-27 |
| Burnt custard tart, studio still on the seamless navy set | Menu, the night snacks | Nano Banana 2, 4K still | `550fcdae` | 2026-11-28 |
| Olive oil and orange cake, studio still on the seamless navy set | Menu, the night snacks | Nano Banana 2, 4K still | `99018d8b` | 2026-11-28 |
| Dark chocolate with sea salt, studio still on the seamless navy set | Menu, the night snacks | Nano Banana 2, 4K still | `249abc6a` | 2026-11-28 |
| Burnt custard tart on linen | Not used: shot on a linen tablecloth, not the seamless navy set | Nano Banana 2, 4K still | `54ef8076` | 2026-11-28 |
| The house cup with its crema, studio still relit like Lantern's | Start and end of the `cup-crema` turn; reference for hero keyframe 1 | Nano Banana 2, 4K edit of the house cup | `8bb4ee69` | 2026-12-01 |
| The house cup with the milk blooming through the crema, studio still | Start and end of the `cup-bloom` turn; reference for hero keyframe 2 | Nano Banana 2, 4K edit of the house cup | `8969e4fa` | 2026-12-01 |
| The house cup with a rosetta, studio still | Start and end of the `cup-rosetta` turn; reference for hero keyframe 3 | Nano Banana 2, 4K edit of the house cup | `93fca3fd` | 2026-12-01 |
| Lantern, one full slow turn, first frame equals last | The menu bar (`lantern` sequence) | Kling 4.0, 1080p, 1:1, start = end = its studio still | `472e606b` | 2026-12-01 |
| Fog Line, one full slow turn | The menu bar (`fog-line`) | Kling 4.0, 1080p, 1:1, start = end = its studio still | `0b8a06e4` | 2026-12-01 |
| Sodium, one full slow turn | The menu bar (`sodium`) | Kling 4.0, 1080p, 1:1, start = end = its studio still | `5842427f` | 2026-12-01 |
| Night Ferry, one full slow turn | The menu bar (`night-ferry`) | Kling 4.0, 1080p, 1:1, start = end = its studio still | `8efa0866` | 2026-12-01 |
| Low Tide, one full slow turn | The menu bar (`low-tide`) | Kling 4.0, 1080p, 1:1, start = end = its studio still | `9542937d` | 2026-12-01 |
| Umbra, one full slow turn | The menu bar (`umbra`) | Kling 4.0, 1080p, 1:1, start = end = its studio still | `7fd2c808` | 2026-12-01 |
| Wet Cobble, one full slow turn | The menu bar (`wet-cobble`) | Kling 4.0, 1080p, 1:1, start = end = its studio still | `be0b5783` | 2026-12-01 |
| Three O'Clock, one full slow turn | The menu bar (`three-oclock`) | Kling 4.0, 1080p, 1:1, start = end = its studio still | `7d89b431` | 2026-12-01 |
| The house cup with its crema, one full slow turn | Last Tram on the menu bar, and Brew-your-own with no milk (`cup-crema`) | Kling 4.0, 1080p, 1:1, start = end = still `8bb4ee69` | `b4fe9bca` | 2026-12-01 |
| The house cup with the bloom, one full slow turn | Brew-your-own with a spot of foam (`cup-bloom`) | Kling 4.0, 1080p, 1:1, start = end = still `8969e4fa` | `d798c14b` | 2026-12-01 |
| The house cup with the rosetta, one full slow turn | Brew-your-own with whole or oat milk (`cup-rosetta`) | Kling 4.0, 1080p, 1:1, start = end = still `93fca3fd` | `ebd0334c` | 2026-12-01 |
| Hero keyframe 1: the house cup and its crema under the lamp, wide 16:9, camera locked | Start of hero clip A | Nano Banana 2, 4K still | `d2d12c1c` | 2026-12-01 |
| Hero keyframe 2: a thin stream from above, the milk blooming through the crema, no pitcher | Middle of hero clip A | Nano Banana 2, 4K still | `5a89bed1` | 2026-12-01 |
| Hero keyframe 3: the rosetta | End of hero clip A, start of clip B | Nano Banana 2, 4K still | `414261f9` | 2026-12-01 |
| Hero keyframe 4: the last cup, half drunk, the rosetta softened, the lamp dimmer and still warm, the outside clean | End of hero clip B | Nano Banana 2, 4K edit of `f6001e97` | `c133e52e` | 2026-12-02 |
| Hero clip A: crema, the pour, the rosetta forming, 5 s | The landing hero (`hero` sequence), first half | Kling 4.0, 1080p, 16:9, keyframes 1, 2 and 3 | `afb3271b` | 2026-12-02 |
| Hero clip B: the level sinks, the rosetta softens, the lamp dims, 5 s | The landing hero (`hero` sequence), second half | Kling 4.0, 1080p, 16:9, keyframes 3 and 4 | `4adf6a29` | 2026-12-02 |
| Lantern turn, pilot on the other model | Not used: grew a second handle mid-turn and spun the latte art while the handle stayed put | Kling 3.0 Pro, 1:1, start = end = its studio still | `734b006d` | 2026-12-01 |
| Sodium turn, first take | Not used: the mug barely turned, its handle stayed on the right | Kling 4.0, 1080p, 1:1 | `0c5f979e` | 2026-12-01 |
| Hero keyframe 4, first take | Not used: the lamp turned a cool blue-white and lost its sodium glow | Nano Banana 2, 4K still | `5da3ec76` | 2026-12-01 |
| Hero keyframe 4, second take | Not used: a coffee drip mark on the cup's outside; cleaned up as `c133e52e` | Nano Banana 2, 4K still | `f6001e97` | 2026-12-01 |
| The hero as one 10 s clip through all four keyframes | Not used: the stream was already falling at the first frame, and from about 5 s brown stains ran down the cup's outside | Kling 4.0, 1080p, 16:9 | `9c10da7e` | 2026-12-01 |

Notes:

- **The 3D models are retired** (Task S6, 2026-12-02). The live 3D (the hero cup, the 3D menu and
  Brew's cup) gave way to the product sequences (the last note), so the repository no longer holds
  the models' web copies (`public/models/`), `npm run models`, `npm run cup-still`, the cup's still,
  the drinks' stills or the coffee-surface textures. The masters are kept: the cup and the drinks'
  models, the drinks' studio stills and the surfaces stay in the git-ignored `media-src/` (Higgsfield
  held them too, until the subscription ended on 2026-12-11), and the studio stills are still each turn's first and last
  frame. The notes on the models, the cup's still, the surfaces and the drinks' web copies below
  are the record of what was shipped before S6.
- The cup's design (a flared low body, thin rim, rounded loop handle, plain white glaze) is
  Umbrista's own, written into the brief; nothing copies a real product.
- The model's back and underside are inferred from one view. Where the foot meets the saucer, the
  saucer's top face stops short of the foot and the page showed through a thin ring (the saucer has
  an open centre). Fixed in the scene, not the asset (plan Task 9): a glazed disc sits just under
  the saucer's inner edge, its middle hidden inside the foot and shaded darker towards it like the
  crevice where a cup sits. The disc's place and size are measured from the model's own vertices
  (`useCupModel`), so nothing was regenerated.
- Web copy of the cup: `public/models/cup.glb`, **0.82 MB** (budget 2 MB), from the 7.6 MB master by
  `npm run models`: meshopt geometry (positions 14 bits, normals 10, texture coordinates 14) and
  WebP textures at 2048 px (quality 86, normal map 94). Same triangles as the master (about 30,000;
  no simplification). Decoded by three's bundled meshopt decoder; nothing is fetched elsewhere.
- The cup's light copy for the menu's counter: `public/models/cup-lite.glb`, **0.18 MB** (budget
  400 KB), by `npm run models -- cup-lite`, the same steps as the drinks' light versions (512 px
  textures, meshoptimizer's simplifier with a target of a quarter of the vertices and an error bound
  of 0.001); sha256 `cf03b8f653f2b4a941b8013f6792fb8c32d8b641660f7472355fa5b607698da4`. The full cup
  is unchanged, byte for byte.
- The cup's still (`cup-still`, transparent AVIF and WebP at 640 and 1280 px) is not a generated
  asset: `npm run cup-still` renders it from the model with the live scene itself, in the cup's rest
  pose, with its espresso, at night, so the still and the live cup match where the one replaces the
  other.
- The steam loop arrives as HEVC, which not every browser plays; it is always re-encoded to VP9 WebM
  and H.264 MP4.
- The coffee surfaces (owner decision 2026-11-27) replace the code-drawn crema, milk and latte art.
  Their masters are in the git-ignored `media-src/surfaces/`; `npm run media` makes square WebP
  textures at 768 px (used on the high tier: 121, 94 and 66 KB) and 512 px (other tiers: 54, 42
  and 32 KB), WebP quality 55, loaded only with the cup's scene. They were 1024 px at quality 78
  (306, 255 and 167 KB) until the owner's review of 2026-11-27; the cup is never more than about
  700 CSS px across. The rosetta took four tries: `e6ea6e4a`,
  `512456b1` and `38d8d10f` were rejected before `8389ae19`. The shader grades all three
  photographs' browns to one hazel crema (owner review 2026-11-27: the photographs' own crema read
  rust-orange under the sodium lamp), leaving the milk and the art white. For the last cup the owner chose
  live ageing over surface 4: as the last chapter begins, the rosetta's edges soften, its sheen
  flattens and its colour mutes, in the shader: the browns duller and a touch darker, the foam
  towards ivory, never grey or rosy under the lamp.
- The drinks (plan Task 9b; the owner approved the list, each still and each model). Drink 1, Last
  Tram, a double espresso, is the approved cup and has no model of its own. Every other drink has a
  studio still, and its model, about 30,000 triangles with PBR textures, was made from a 1024 px
  copy of that still. The masters (about 10 to 12 MB each) are in
  the git-ignored `media-src/drinks/`.
- Night Ferry and Low Tide are glass drinks, and image to 3D bakes no transmission: their textures
  read frosted and opaque. The menu (plan Task 10) does not give their glass a glass material yet:
  whether one is worth its cost needs a look on a GPU.
- The drinks' studio stills are also the menu's photographs (plan Task 10), shown before the 3D
  arrives and for good under reduced motion or without WebGL: `npm run media` makes `drink-<id>`
  in AVIF and WebP at 640 and 1280 px (7 to 145 KB). Last Tram uses the cup's still. The rejected
  glass Three O'Clock is not encoded.
- The night snacks' stills (owner's go, 2026-11-28) are on the menu's snack cards: `npm run media`
  makes `snack-<id>` in AVIF and WebP at 640 and 1280 px (19 to 90 KB) from the masters in the
  git-ignored `media-src/snacks/`. The rejected linen tart and the contact sheets there are never
  encoded.
- Web copies of the drinks, by `npm run models`, the same steps as the cup's (meshopt, WebP at
  quality 86, normal map 94). Each drink has two: `public/models/drinks/<id>.glb`, the full model
  for the bar (budget 1.5 MB, every triangle of the master, textures at 2048 px unless that is over
  budget, then 1024), and `public/models/drinks/<id>-lite.glb` for the counter, where all eight
  show at once and small (budget 400 KB, textures at 512 px, geometry cut by meshoptimizer's
  simplifier with a target of a quarter of the vertices and an error bound of 0.001 of the model's
  size; the bound stops it first, at a third to a half of the triangles). Three O'Clock's light
  version needed an error bound of 0.002 to fit. The light versions keep the full model's
  outline (its height-by-height profile within about 1%), stay one piece and open no new holes in
  the mesh.

  | Drink | Full | Full textures | Full sha256 | Light | Light triangles | Light sha256 |
  |---|---|---|---|---|---|---|
  | `fog-line` | 1.39 MB | 2048 px | `9532451bbc2e2089e3f4972d064f23f225331a7d970c8ff4daf5123fa9d4df47` | 0.30 MB | 13,203 of 30,621 | `92e3014428ce81eadd5771d7de8349cad8701fb0105c44fb55de68ece66baaa2` |
  | `lantern` | 0.81 MB | 1024 px | `8f59e06c4b3ca4320fada2f73e4f4952a73b28607d419342fab0fb82fdc77141` | 0.34 MB | 12,326 of 29,657 | `0e30709f553957c5b07b821011bde1708556e1af0b4cda02a06a9a57178e9339` |
  | `sodium` | 0.71 MB | 1024 px | `e889be0b757cbe4669b6ee34e60279cf931ed659b448ffc3a2c2be00bb0dca1b` | 0.32 MB | 13,175 of 30,813 | `75cce585b101a8d31ffbaf52d96110eec90c6db0fbf62ae9f5fb6d62a4308af6` |
  | `night-ferry` | 0.85 MB | 1024 px | `5cc1d0fe8e73df16e7b752f824ff821e495b44442b48fb400d8e33181c6e380f` | 0.33 MB | 12,628 of 29,801 | `ae1366ab1b4b0ad94e9e26397074e789c68b45d73b24fa411932dbbcecb057e9` |
  | `low-tide` | 0.78 MB | 1024 px | `34721e8ff0a0a26b9469adcc9e25b9b4f85d98796d40803124309e6c994307b6` | 0.30 MB | 10,644 of 30,941 | `eb1a70789705c9f60bfcfe7c007adc1ea03d900c24be81c18558e046e5b92784` |
  | `umbra` | 0.87 MB | 1024 px | `8359c4a5e736f60d75d26d54601b5c0d2cefe24de11633d643f50863bf3f8c1d` | 0.37 MB | 15,420 of 30,668 | `eb962888c2a020be78d1f4069218f447b6876c473451801b3c001c1ecc634889` |
  | `wet-cobble` | 0.80 MB | 1024 px | `cfd8eb7289a227f2b2a34b80e2bd33be71008d1e9d22d267318936f36f9464a2` | 0.33 MB | 12,100 of 29,791 | `01f1a1a29752805db43af581325e207d6b460acea5e5af88ec1f6af7f6913678` |
  | `three-oclock` | 0.84 MB | 1024 px | `2f1b6f9dc1033131833cc4d1260d30c3dad5bdd6aa18e521f319da46589fe406` | 0.39 MB | 14,406 of 30,933 | `6542c2d00ca26d9a626b0ab7d8b1c2e1a64d59bac466b0e3ae96863b5db7c459` |
- The product sequences (owner decision 2026-12-01, `docs/specs/2026-12-01-scroll-video-products-design.md`)
  replace the live 3D with clips played frame by frame by scroll and drag. The masters (1440 px
  square turns, and the hero's two 1928 x 1072 halves, all 121 frames at 24 fps) are in the
  git-ignored `media-src/sequences/`, where the rejected takes are kept under `*-rejected-*.mp4`
  and never cut. `npm run frames` (one sequence at a time: `-- --only <id>`, ffmpeg on one thread)
  writes `public/sequences/<id>/d/` (desktop) and `m/` (phones) as `f001.webp` onwards, and
  `src/sequence/manifest.ts`. A turn's last frame equals its first, so 60 frames are kept from
  frames 0 to 118, every second one, and the turn wraps without a repeated frame. The hero joins
  clip A and clip B (B's first frame equals A's last and is dropped): 241 frames, of which 120 are
  kept from first to last, centre-cropped to 16:9 (1906 x 1072) before scaling. Each tier takes
  the highest WebP quality, in steps of 5 from 85, that fits its budget (turns 1.0 MB desktop and
  0.4 MB phone, the hero 4 MB and 1.5 MB, 1 MB = 1,000,000 bytes), and never less than 55. Total
  17.92 MB of a 20 MB budget.

  | Sequence | Frames | Desktop | Desktop quality | Phone | Phone quality |
  |---|---|---|---|---|---|
  | `hero` | 120 | 2.52 MB at 1280 x 720 | 85 | 1.11 MB at 640 x 360 | 85 |
  | `cup-crema` | 60 | 0.98 MB at 720 px | 85 | 0.34 MB at 360 px | 80 |
  | `cup-bloom` | 60 | 0.90 MB | 80 | 0.38 MB | 80 |
  | `cup-rosetta` | 60 | 0.90 MB | 80 | 0.40 MB | 80 |
  | `lantern` | 60 | 0.93 MB | 80 | 0.39 MB | 80 |
  | `fog-line` | 60 | 0.92 MB | 85 | 0.35 MB | 85 |
  | `sodium` | 60 | 0.92 MB | 75 | 0.36 MB | 75 |
  | `night-ferry` | 60 | 0.99 MB | 55 | 0.40 MB | 60 |
  | `low-tide` | 60 | 0.83 MB | 75 | 0.39 MB | 80 |
  | `umbra` | 60 | 0.99 MB | 75 | 0.36 MB | 75 |
  | `wet-cobble` | 60 | 0.84 MB | 75 | 0.34 MB | 75 |
  | `three-oclock` | 60 | 0.99 MB | 75 | 0.40 MB | 75 |

  Night Ferry's cut glass and ice are the costliest to compress: it fits only at the quality
  floor on desktop (55) and at 60 on phones.
