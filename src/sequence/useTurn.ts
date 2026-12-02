import { useMemo, useState, type PointerEvent } from 'react'
import { createStore, type ReadonlyStore, type Store } from './store'

/*
 * Turning a product by hand: a sideways drag, the arrow keys or two buttons. The result is an
 * offset in frames, held in a store outside React, so a drag redraws the canvas and nothing else.
 *
 * Vertical swipes and pinches stay the page's (the surface sets `touch-action: pan-y pinch-zoom`):
 * a drag only takes the pointer once it has gone INTENT_PX sideways, more than up or down. This is
 * the same rule the 3D cup's drag surface used (src/scene/cup/CupControls.tsx).
 */

/** Sideways travel, in CSS pixels, before a drag is taken as turning rather than scrolling. */
export const INTENT_PX = 6

/** Frames per button press or arrow key: a 24th of the sequence, at least one. */
export function turnStep(count: number): number {
  return Math.max(1, Math.round(count / 24))
}

/** What the player reads: how far the visitor has turned it, in frames (may be fractional). */
export interface TurnState {
  readonly offset: ReadonlyStore<number>
}

type Handler = (event: PointerEvent<HTMLElement>) => void

export interface TurnBind {
  onPointerDown: Handler
  onPointerMove: Handler
  onPointerUp: Handler
  onPointerCancel: Handler
}

export interface Turn extends TurnState {
  /** Spread onto the surface that is dragged. */
  readonly bind: TurnBind
  left(): void
  right(): void
}

export interface TurnOptions {
  /** Frames in the sequence. */
  count: number
  /** Does the sequence loop? A loop turns round for ever; a clip stops a sequence away. */
  loop: boolean
}

interface Drag {
  pointerId: number
  x: number
  y: number
  /** The offset when the pointer went down. */
  base: number
  /** The surface's width in CSS pixels: dragging across it turns once round. */
  width: number
  /** Undecided until the pointer has moved past the intent. */
  turning: boolean
}

/** The turn's behaviour, outside React, around a store the hook keeps. */
export function createTurn(offset: Store<number>, { count, loop }: TurnOptions): Turn {
  const step = turnStep(count)
  // A loop's offset stays within one turn; a clip's within one sequence either way.
  const settle = (value: number) =>
    loop ? ((value % count) + count) % count : Math.min(count - 1, Math.max(1 - count, value))
  let drag: Drag | null = null

  const end: Handler = (event) => {
    if (!drag || drag.pointerId !== event.pointerId) return
    const surface = event.currentTarget
    if (drag.turning) {
      delete surface.dataset.dragging
      if (surface.hasPointerCapture?.(event.pointerId)) surface.releasePointerCapture(event.pointerId)
    }
    drag = null
  }

  return {
    offset,
    left: () => offset.set(settle(offset.get() - step)),
    right: () => offset.set(settle(offset.get() + step)),
    bind: {
      onPointerDown(event) {
        if (!event.isPrimary || (event.pointerType === 'mouse' && event.button !== 0)) return
        drag = {
          pointerId: event.pointerId,
          x: event.clientX,
          y: event.clientY,
          base: offset.get(),
          width: event.currentTarget.getBoundingClientRect().width,
          turning: false,
        }
      },
      onPointerMove(event) {
        if (!drag || drag.pointerId !== event.pointerId) return
        // A mouse with no button held has been let go somewhere the surface did not hear.
        if (event.pointerType === 'mouse' && event.buttons === 0) {
          end(event)
          return
        }
        const dx = event.clientX - drag.x
        if (!drag.turning) {
          const across = Math.abs(dx)
          const down = Math.abs(event.clientY - drag.y)
          if (down > across && down >= INTENT_PX) {
            // A vertical swipe: the page scrolls, for the rest of this touch.
            drag = null
            return
          }
          if (across < INTENT_PX || across <= down) return
          drag.turning = true
          try {
            event.currentTarget.setPointerCapture(event.pointerId)
          } catch {
            // The pointer may already be gone; the drag still works while it is over the surface.
          }
          event.currentTarget.dataset.dragging = ''
        }
        if (drag.width > 0) offset.set(settle(drag.base + (dx / drag.width) * count))
      },
      onPointerUp: end,
      onPointerCancel: end,
    },
  }
}

/** A turn for a sequence of `count` frames: pass it to `<FrameSequence turn>`. */
export function useTurn({ count, loop }: TurnOptions): Turn {
  const [offset] = useState(() => createStore(0))
  return useMemo(() => createTurn(offset, { count, loop }), [offset, count, loop])
}
