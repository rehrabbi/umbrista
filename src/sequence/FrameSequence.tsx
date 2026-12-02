import { useCallback, useEffect, useRef, useState, useSyncExternalStore, type KeyboardEvent } from 'react'
import { useMaxWidth, usePrefersReducedMotion } from '../media/usePrefersReducedMotion'
import { useScenesMayStart } from '../scene/gate'
import { frameFor } from './frameIndex'
import { createFrameLoader, type FrameLoader } from './frameLoader'
import { SEQUENCES, type SequenceId, type SequenceTier } from './manifest'
import { frameUrl } from './plan'
import type { ReadonlyStore } from './store'
import type { Turn } from './useTurn'
import './FrameSequence.css'

/*
 * A product video played frame by frame: by scroll (the `progress` store) and by hand (a `turn`).
 *
 * The first paint is a plain <img> of frame 0, so the page's first screen costs one small image.
 * Once the visitor shows intent (src/scene/gate.ts) a canvas mounts over it and the frames load,
 * nearest the current one first; until a frame has arrived the canvas keeps the nearest one that
 * has, so a fast scroll never shows a blank. Drawing happens outside React, on an animation frame
 * asked for only when the store or the turn changes (no idle loop). Far off screen the frames are
 * let go, so their decoded pixels can be freed; they load again on the way back.
 *
 * Under reduced motion it is only the still: no canvas, no frames, no scroll. A turn still has its
 * buttons and arrow keys, each press swapping the still for the frame it asks for (a step the
 * visitor asks for is not unrequested motion), but no drag.
 */

/** At this viewport width or narrower, the phone tier of frames is used. */
const PHONE_MAX_PX = 720
/** The canvas is drawn at no more than this many device pixels per CSS pixel. */
const MAX_DPR = 2
/** The frames are kept while the sequence is within this distance of the screen. */
const NEAR = '150%'
/** The page's navy (--color-bg), if the stylesheet cannot be read. */
const NAVY = '#0d1524'

export interface TurnLabels {
  /** The left button's name, such as "Turn Lantern left". */
  left: string
  /** The right button's name, such as "Turn Lantern right". */
  right: string
  /** The focusable figure's name, such as "Lantern: use the left and right arrow keys to turn". */
  surface: string
}

const DEFAULT_LABELS: TurnLabels = {
  left: 'Turn left',
  right: 'Turn right',
  surface: 'Use the left and right arrow keys to turn',
}

export type Fit = 'cover' | 'contain'

export interface FrameSequenceProps {
  id: SequenceId
  /** How far through the sequence, 0 to 1 (a loop's 1 is one whole turn). */
  progress: ReadonlyStore<number>
  /** Describes what the sequence shows. */
  alt: string
  /** From `useTurn`: adds drag, arrow keys and two buttons. */
  turn?: Turn
  /** The accessible names of the buttons and of the figure that takes the arrow keys. */
  turnLabels?: TurnLabels
  /** `cover` crops to fill the box (the default); `contain` letterboxes on the page navy. */
  fit?: Fit
  /** `soft` (the default) fades the edges into the page; `none` when it sits on matching navy. */
  mask?: 'soft' | 'none'
  className?: string
}

export function FrameSequence({
  id,
  progress,
  alt,
  turn,
  turnLabels = DEFAULT_LABELS,
  fit = 'cover',
  mask = 'soft',
  className,
}: FrameSequenceProps) {
  const reduced = usePrefersReducedMotion()
  const phone = useMaxWidth(PHONE_MAX_PX + 1)
  const mayStart = useScenesMayStart()
  const tier: SequenceTier = phone ? 'm' : 'd'
  const sequence = SEQUENCES[id]
  const width = sequence.tiers[tier]
  const height = Math.round((width * sequence.aspect[1]) / sequence.aspect[0])
  const live = mayStart && !reduced
  // Dragging, and the canvas following the turn, are for full motion only.
  const dragging = reduced ? undefined : turn
  const offset = dragging?.offset
  // Under reduced motion the still itself shows the frame the turn has stepped to.
  const stepped = useStoreValue(reduced ? turn?.offset : undefined)
  const stillIndex = reduced && turn ? frameFor(0, stepped, sequence.frames, sequence.loop) : 0

  // Ready belongs to one sequence at one tier: given another, the player starts clean.
  const scene = `${id}/${tier}`
  const [readyScene, setReadyScene] = useState<string | null>(null)
  const ready = readyScene === scene
  const figureRef = useRef<HTMLElement>(null)
  const canvasRef = useRef<HTMLCanvasElement>(null)

  useEffect(() => {
    const figure = figureRef.current
    const canvas = canvasRef.current
    if (!live || !figure || !canvas) return
    const context = canvas.getContext('2d')
    if (!context) return
    const onReady = () => setReadyScene(`${id}/${tier}`)
    return play({ figure, canvas, context, id, tier, progress, offset, fit, onReady })
  }, [live, id, tier, progress, offset, fit])

  const shown = live && ready
  const classes = ['frame-sequence', dragging && 'frame-sequence--turns', className].filter(Boolean).join(' ')

  const onKeyDown = turn
    ? (event: KeyboardEvent<HTMLElement>) => {
        if (event.target !== event.currentTarget || event.altKey || event.ctrlKey || event.metaKey) return
        if (event.key === 'ArrowLeft') turn.left()
        else if (event.key === 'ArrowRight') turn.right()
        else return
        event.preventDefault()
      }
    : undefined

  return (
    <figure
      ref={figureRef}
      className={classes}
      data-fit={fit}
      data-mask={mask}
      data-live={shown ? 'ready' : undefined}
      tabIndex={turn ? 0 : undefined}
      aria-label={turn ? turnLabels.surface : undefined}
      aria-keyshortcuts={turn ? 'ArrowLeft ArrowRight' : undefined}
      onKeyDown={onKeyDown}
    >
      <div className="frame-sequence__media" {...dragging?.bind}>
        <img
          className="frame-sequence__still"
          src={frameUrl(id, tier, stillIndex)}
          // Once the canvas has drawn, it carries the description; the still is only underneath.
          alt={shown ? '' : alt}
          width={width}
          height={height}
          decoding="async"
          draggable={false}
        />
        {live && (
          <canvas
            // A fresh, blank canvas for each sequence and tier, so no old frame is left showing.
            key={scene}
            ref={canvasRef}
            className="frame-sequence__canvas"
            role="img"
            aria-label={alt}
            aria-hidden={shown ? undefined : true}
          />
        )}
      </div>
      {turn && (
        <div className="frame-sequence__turn">
          <button type="button" className="frame-sequence__step" aria-label={turnLabels.left} onClick={turn.left}>
            <span aria-hidden="true">←</span>
          </button>
          <button type="button" className="frame-sequence__step" aria-label={turnLabels.right} onClick={turn.right}>
            <span aria-hidden="true">→</span>
          </button>
        </div>
      )}
    </figure>
  )
}

const NO_STORE: ReadonlyStore<number> = { get: () => 0, subscribe: () => () => {} }

/** A store's value as React state, or 0 without a store. */
function useStoreValue(store: ReadonlyStore<number> | undefined): number {
  const source = store ?? NO_STORE
  const subscribe = useCallback((listener: () => void) => source.subscribe(listener), [source])
  const get = useCallback(() => source.get(), [source])
  return useSyncExternalStore(subscribe, get, get)
}

interface Playback {
  figure: HTMLElement
  canvas: HTMLCanvasElement
  context: CanvasRenderingContext2D
  id: SequenceId
  tier: SequenceTier
  progress: ReadonlyStore<number>
  offset: ReadonlyStore<number> | undefined
  fit: Fit
  onReady: () => void
}

/** Draws the sequence onto the canvas until the returned function stops it. Plain DOM, no React. */
function play({ figure, canvas, context, id, tier, progress, offset, fit, onReady }: Playback): () => void {
  const { frames: count, loop, aspect } = SEQUENCES[id]
  const fallbackWidth = SEQUENCES[id].tiers[tier]
  let loader: FrameLoader | null = null
  let stops: (() => void)[] = []
  let raf = 0
  let drawn: HTMLImageElement | null = null
  // The canvas must be measured (and so redrawn) before the next draw: first, and after a resize.
  let measured = false
  let background = NAVY
  let readyOnce = false

  const schedule = () => {
    if (!raf && loader) raf = requestAnimationFrame(draw)
  }

  /** Sizes the canvas to its box at the capped pixel ratio. Reads layout once per resize, not per frame. */
  function measure(): void {
    measured = true
    const rect = canvas.getBoundingClientRect()
    const ratio = Math.min(window.devicePixelRatio || 1, MAX_DPR)
    const cssWidth = rect.width || fallbackWidth
    const cssHeight = rect.height || (cssWidth * aspect[1]) / aspect[0]
    canvas.width = Math.max(1, Math.round(cssWidth * ratio))
    canvas.height = Math.max(1, Math.round(cssHeight * ratio))
    background = getComputedStyle(figure).getPropertyValue('--color-bg').trim() || NAVY
    drawn = null
  }

  function draw(): void {
    raf = 0
    if (!loader) return
    const target = frameFor(progress.get(), offset?.get() ?? 0, count, loop)
    loader.want(target)
    const index = loader.nearestIndex(target)
    const image = index < 0 ? null : loader.nearest(index)
    // Nothing has arrived yet: leave the canvas as it is (the still shows through until it draws).
    if (!image) return
    if (!measured) measure()
    if (image === drawn) return
    paint(context, image, canvas.width, canvas.height, fit, background)
    drawn = image
    figure.dataset.frame = String(index)
    if (!readyOnce) {
      readyOnce = true
      onReady()
    }
  }

  function wake(): void {
    if (loader) return
    loader = createFrameLoader(id, tier, { onLoad: schedule })
    stops = [progress.subscribe(schedule)]
    if (offset) stops.push(offset.subscribe(schedule))
    drawn = null
    schedule()
  }

  function sleep(): void {
    if (!loader) return
    loader.release()
    loader = null
    for (const stop of stops) stop()
    stops = []
    cancelAnimationFrame(raf)
    raf = 0
    drawn = null
    // Free the canvas's own pixels as well; the still underneath shows until it draws again.
    canvas.width = 0
    canvas.height = 0
    measured = false
    delete figure.dataset.frame
  }

  const resized = () => {
    measured = false
    schedule()
  }
  const resizes = new ResizeObserver(resized)
  resizes.observe(canvas)
  // Moving to a screen with another pixel ratio changes no CSS size, so the observer misses it.
  // The query names one ratio, so each change rebuilds it for the new ratio before redrawing.
  let density: MediaQueryList | null = null
  const watchDensity = () => {
    density?.removeEventListener('change', densityChanged)
    density = window.matchMedia(`(resolution: ${window.devicePixelRatio || 1}dppx)`)
    density.addEventListener('change', densityChanged)
  }
  function densityChanged(): void {
    watchDensity()
    resized()
  }
  watchDensity()

  let nearby: IntersectionObserver | null = null
  if (typeof IntersectionObserver === 'undefined') wake()
  else {
    nearby = new IntersectionObserver(
      (entries) => {
        const entry = entries.at(-1)
        if (!entry) return
        if (entry.isIntersecting) wake()
        else sleep()
      },
      { rootMargin: NEAR },
    )
    nearby.observe(figure)
  }

  return () => {
    sleep()
    delete figure.dataset.frame
    nearby?.disconnect()
    resizes.disconnect()
    density?.removeEventListener('change', densityChanged)
  }
}

/** Draws one frame: `cover` crops it to fill the canvas, `contain` letterboxes it on `background`. */
function paint(
  context: CanvasRenderingContext2D,
  image: HTMLImageElement,
  width: number,
  height: number,
  fit: Fit,
  background: string,
): void {
  const imageWidth = image.naturalWidth || width
  const imageHeight = image.naturalHeight || height
  const scale =
    fit === 'cover'
      ? Math.max(width / imageWidth, height / imageHeight)
      : Math.min(width / imageWidth, height / imageHeight)
  const drawWidth = Math.round(imageWidth * scale)
  const drawHeight = Math.round(imageHeight * scale)
  if (fit === 'contain') {
    context.fillStyle = background
    context.fillRect(0, 0, width, height)
  } else {
    context.clearRect(0, 0, width, height)
  }
  context.drawImage(image, (width - drawWidth) / 2, (height - drawHeight) / 2, drawWidth, drawHeight)
}
