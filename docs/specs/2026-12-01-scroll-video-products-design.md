# Scroll-played product videos — design

Date: 2026-12-01. Status: draft for the owner's approval. Amends `docs/specs/2026-11-26-umbrista-design.md`
(sections on the hero cup, the 3D menu and Brew-your-own). Where the two disagree, this document wins once approved.

## Intent

The owner wants every product on the site to look like Apple's product pages: a photoreal **AI-generated video** of
the product that plays **frame by frame as the visitor scrolls**, and that the visitor can also **drag to turn**.
Stop scrolling and it holds on that frame; scroll back and it rewinds. Each frame is a real photograph-like image, so
it reads as more realistic than the live 3D models it replaces.

The owner tried a throwaway demo on 2026-12-01 (`.superpowers/lookdev/scrub-demo`, the landing's steam video cut
into 145 frames and drawn by scroll) and approved the feel: "That's it, plan it".

## Owner decisions (2026-12-01)

- **Scope: everywhere, Brew-your-own too.** The live 3D hero cup, the 3D menu (bar and counter) and Brew-your-own's
  3D cup are all replaced by scroll-played video sequences.
- **Interaction: scroll, plus drag to turn.**
- **Look: the studio style of the approved drink and snack photos** — seamless navy set, one warm sodium-lamp light
  from the upper left, the same three-quarter high camera — so every product reads as one family.
- **Budget: up to ~550 credits** (the whole balance on 2026-12-01), each clip and each retry still on its own go.
- **Model: Kling 4.0, 1080p** (owner, after the pilot, 2026-12-01). Pilot on Lantern, same prompt, start = end =
  the approved still: Kling 3.0 Pro (job `734b006d`) grew a second handle mid-turn and spun the latte art while the
  handle stayed put — rejected; Kling 4.0 (job `472e606b`) turned as one solid cup and looped cleanly — accepted, and
  it is Lantern's sequence.
- **Brew: the picture follows the milk only.** Roast and beans show in the live description and price, not the
  picture — no colour grading of frames.
- **The landing's pour is implied:** a thin stream enters from above the frame and the milk blooms through the
  crema. No pitcher (no new object to keep consistent).
- Unchanged owner rules: no boxed or framed media; photoreal, never drawn; nothing generated without the owner's go
  for that asset, with prompt, model and cost shown first; no AI attribution anywhere.

## Goals

1. Each product has its own sequence: a short AI video, cut into numbered still frames, drawn on a canvas at the frame
   that matches the scroll position (and the drag offset).
2. The landing tells the cup's story as one long pinned sequence; the menu gives each drink its own sequence; Brew
   shows the cup for the visitor's choice.
3. The site stays fast: the first frame is the first paint, the rest load in the background, phones get a lighter
   set, and the Lighthouse budget (performance ≥ 90, LCP ≤ 2.5 s, CLS ≤ 0.05 on `/`, `/menu`, `/visit`) still holds.
4. Every sequence is accessible: reduced motion and no-JavaScript visitors get one good still and all information as
   text; drag has a keyboard and button equivalent.

## Non-goals

- No live 3D anywhere once this ships (three.js, @react-three/fiber and drei, the cup and drink models leave the
  site; the models stay in `media-src/` and git history).
- No sound. No autoplaying video files on the page (frames only).
- No new product photography beyond what the sequences need.

## Anti-goals (would make it a failure even if it works)

- Jank: frames that skip, flash black, or lag the scroll.
- A heavy site: megabytes downloaded before anything shows, or a slower first paint than today.
- Products that look different from each other (lighting, set, angle drifting between clips) or from the approved
  photos.
- Morphing AI artefacts: a cup handle that melts, a glass that changes shape mid-turn, liquid that flickers.

## The sequences

| Where | Sequence | Source | Length |
|---|---|---|---|
| Landing, chapters 2–5 | The house cup under the lamp: espresso turns → milk pours in → rosetta blooms → the last cup, cooled | AI video from the approved cup still (`b22ab85d`) and surface photos | ~10 s, 16:9, 1080p (two 5 s clips joined if the model can't hold 10 s) |
| Menu bar, one per drink (8 drinks + Last Tram) | One full slow turn of the drink, first frame = last frame | AI video from each approved drink studio still (`media-src/drinks/*.png`) as both the start and end image | ~5 s each, 1:1 |
| Menu counter | All nine drinks in a row | The **first frame** of each drink sequence (= the approved still), as stills; no scrubbing on the counter | — |
| Brew-your-own | The cup for the chosen milk: no milk (crema), a spot of foam (bloom), whole/oat (rosetta) | Three AI videos, each one full slow turn, first frame = last frame | ~5 s each, 1:1 |
| Night snacks | Unchanged: the three approved stills | — | — |

Brew's roast and beans are not shown in the picture (owner decision); 144 combinations need only 3 videos.

**Menu drinks, scroll and drag together:** as a drink section scrolls through the screen, its turn follows the
scroll (the drink is mid-turn while it passes); drag adds to that, and because each clip starts and ends on the same
frame, the turn **wraps** — the visitor can spin it all the way round. The idle frame is frame 0, which is the
approved still, so the counter, the first paint and the sequence agree.

**Framing for phones:** clips are composed crop-safe — the product centred in the middle third of the frame with
quiet navy around it — so a cover-fitted crop on a portrait phone keeps the whole product. The hero (16:9) keeps the
cup in the centre third; on a portrait phone the canvas shows that centre.

The landing's chapter 1 (the craft steam film) and the street/window photos stay as they are.

## How it works

- **Frames, not video.** Each clip is cut with `ffmpeg` into numbered frames by a list-driven, repeatable script
  (`npm run frames`, like `npm run media`), single-threaded, from masters kept out of git in `media-src/sequences/`.
  Two tiers: desktop (e.g. 1280 px wide for the hero, 900 px for drinks) and phone (≈ half), WebP (AVIF where it
  pays). Frame count per sequence chosen for smoothness against weight — target ~60–90 frames for a drink, ~120 for
  the hero.
- **Player.** One reusable component (`FrameSequence`) draws the frame for a progress value 0–1 onto a canvas,
  cover-fitted, at device pixel ratio ≤ 2. Progress comes from the existing scroll store (Lenis + ScrollTrigger),
  outside React, so a scroll frame never re-renders React. If the wanted frame isn't loaded yet, it draws the nearest
  loaded one.
- **Loading.** The first frame is a normal responsive image (the LCP still, preloaded where it is the first paint).
  The rest of a sequence loads only when the visitor shows intent or the sequence comes near the screen (the existing
  intent gate), lowest-to-highest priority by distance from the current frame, and is released when far away.
- **Drag to turn.** On the menu drinks and on Brew, horizontal drag (after a small intent threshold, so vertical
  scrolling and pinch-zoom still work) moves the frame index; Turn left / Turn right buttons and the arrow keys do the
  same. Momentum eases out briefly. On the landing, scroll only.
- **Pinned chapters.** The landing hero sequence is pinned while it plays, with the chapter headlines fading at set
  points (as in the demo and today's journey).
- **Reduced motion / no JS / no canvas.** The first frame (or a chosen key frame per chapter) as a still; nothing
  scrubs; all names, prices and descriptions stay text.
- **No boxed media.** Frames are shot on the navy set and the canvas edges fade into the page (the soft mask used
  today), never a visible rectangle.

## Generation plan (each asset needs the owner's go)

- **Kling, by the owner's choice.** Free cost estimates on 2026-12-01, silent, 5 s:
  - Kling 3.0 Standard 7.5 credits, Pro 8.75 — takes a start image **and an end image**, so a turn can end on its
    first frame and loop seamlessly. Used for the drinks and Brew (Pro).
  - Kling 4.0, 1080p, 18.75 — takes a start image, an end image **and ordered middle keyframes**, so the hero can be
    steered through espresso → pour → rosetta → last cup using the approved surface photos. Used for the hero (~10 s,
    ≈ 37.5).
  - For comparison: Seedance 2.5 80 (1080p) / 35 (720p); MAGI-2 12.5; Kling 2.6 5.
- **Paid pilot first:** Lantern as one full turn on Kling 3.0 Pro **and** Kling 4.0 (≈ 27.5 credits), cut into
  frames and shown in the demo player; the owner picks per use.
- **Estimated total:** 12 turns on Kling 3.0 Pro ≈ 105 + the hero on Kling 4.0 ≈ 37.5 → **≈ 145 credits**, leaving
  ample room under the ~550 ceiling for retries. Every clip and retry still needs its own go.
- **Prompts.** Written per product from a storyboard (opening still = the approved photo; motion = a slow, steady
  turntable or the pour; camera locked; lighting, set and lens fixed) and tightened before each go. Each clip's job
  ID is recorded in `docs/brand.md`.
- **Consistency checks before accepting a clip:** no shape drift of the vessel, the handle or the glass; liquid
  stable; the light and set matching the stills; a turn smooth enough to scrub both ways.

## Where frames live, and the order of work

- **Frames are committed web derivatives**, like `public/media/` today: `public/sequences/<id>/<tier>/f###.webp` plus
  a small manifest per sequence (frame count, sizes, first-frame still). Masters (the generated clips) stay out of git
  in `media-src/sequences/`, found again by job ID in `docs/brand.md`. `npm run frames` is run by hand, one sequence at
  a time, single-threaded, after a clip is accepted; CI and Vercel only serve what is committed. Total committed
  frames stay within ~20 MB; a re-cut replaces files rather than adding versions where possible.
- **No half-converted site:** the player lands first (with the existing stills standing in), then each place swaps
  from 3D to its sequence only when that sequence is accepted. The live 3D stays until its replacement is in; the
  three.js packages leave in the last step, once nothing uses them.

## Performance budget

- Per drink sequence ≤ ~1.5 MB desktop / ≤ ~0.6 MB phone; hero ≤ ~4 MB desktop / ≤ ~1.5 MB phone, all loaded after
  first paint.
- Removing three.js, r3f, drei and the meshopt decoder lightens the JavaScript; Lighthouse should improve. The budget
  checks stay required on `/`, `/menu`, `/visit`.

## Testing

- Unit: the frame index for a progress and a drag offset (clamped, both directions); nearest-loaded fallback; load
  priority order; release of far frames; reduced motion shows the still and never subscribes to scroll; keyboard and
  buttons move the frame; a wrapping turn passes from the last frame to the first; Brew shows the sequence for the
  chosen milk.
- E2E on CI: scrolling the landing changes the drawn frame; the menu drag and buttons turn a drink; no layout shift
  when sequences load; reduced motion shows stills.
- Lighthouse on CI as today.

## What this replaces, and what stays

- Replaced: the live hero cup (HeroCup, liquid shaders, physics, the cup still crossfade), the menu's 3D counter and
  bar scenes and model loading, Brew's 3D BrewCup. Their behaviour contracts that still apply (stills first, intent
  gate, reduced motion, no boxed media, per-drink loading) carry over to the sequences.
- Stays: the scroll journey and chapter structure, kinetic type, the menu and cart, Brew's form and pricing, all
  visitor actions and the backend.

## Left to the builder

The exact frame counts and widths per tier (within the budget), the WebP/AVIF choice per sequence, momentum
constants, cache headers, and how the landing's pinned scroll distance maps to frames.

## Settled by the pilot

Kling 4.0 at 1080p for every turn (18.75 credits per 5 s clip); a full turn holds its shape and loops, so drag wraps.
Estimated total: 11 more turns ≈ 206 credits plus the hero ≈ 37.5 → ≈ 245 with the pilot, under the ~550 ceiling.

## Still open

Whether the hero is one 10 s Kling 4.0 clip with keyframes or two 5 s clips joined (decided with its shot plan).
Last Tram and the three Brew cups need approved start stills of the house cup (crema, foam bloom, rosetta) before
their turns can be generated.
