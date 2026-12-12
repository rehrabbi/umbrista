/**
 * Depth that follows the visitor (owner's word, 2026-12-12: immersive). Where the visitor looks
 * from, as two numbers from -1 to 1 on the document root, `--look-x` and `--look-y`: from the mouse
 * on a computer, and from how a phone is tilted, against how it was first held, where the phone
 * tells the page without asking. The pages' layers read them (photographs far back, beans and the
 * cup in the middle, the drifting props nearest), each moving its own distance by `transform`, so
 * the scene shifts like a room seen from a step aside. The look eases towards where it is going,
 * and nothing runs while it stands still. With reduced motion it never starts, and the CSS that
 * reads it sits behind the same preference.
 */

export interface Look {
  x: number
  y: number
}

const clamp = (value: number) => Math.max(-1, Math.min(1, value))

/** The pointer as a look from the middle of the screen: -1 at one edge, 1 at the other. */
export function lookFromPointer(clientX: number, clientY: number, width: number, height: number): Look {
  if (!(width > 0) || !(height > 0)) return { x: 0, y: 0 }
  return { x: clamp((clientX / width) * 2 - 1), y: clamp((clientY / height) * 2 - 1) }
}

/** How far a phone is tilted for a full look, in degrees. */
const FULL_TILT = 25

/** A phone's tilt as a look: side to side (gamma), and forward or back from how it was first held (beta). */
export function lookFromTilt(gamma: number | null, beta: number | null, restBeta: number): Look {
  if (gamma === null || beta === null || !Number.isFinite(gamma) || !Number.isFinite(beta)) return { x: 0, y: 0 }
  return { x: clamp(gamma / FULL_TILT), y: clamp((beta - restBeta) / FULL_TILT) }
}

/** One frame's step of the look towards where it is going. */
export function easeTowards(current: number, target: number, amount = 0.08): number {
  const next = current + (target - current) * amount
  return Math.abs(target - next) < 0.001 ? target : next
}

/** Starts following the visitor; returns how to stop. Writes nothing under reduced motion. */
export function startDepth(root: HTMLElement = document.documentElement): () => void {
  if (typeof window.matchMedia !== 'function' || window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
    return () => {}
  }
  const current: Look = { x: 0, y: 0 }
  const target: Look = { x: 0, y: 0 }
  let frame = 0

  const step = () => {
    current.x = easeTowards(current.x, target.x)
    current.y = easeTowards(current.y, target.y)
    root.style.setProperty('--look-x', current.x.toFixed(3))
    root.style.setProperty('--look-y', current.y.toFixed(3))
    frame = current.x === target.x && current.y === target.y ? 0 : requestAnimationFrame(step)
  }
  const aim = (look: Look) => {
    target.x = look.x
    target.y = look.y
    if (!frame) frame = requestAnimationFrame(step)
  }

  const onPointer = (event: PointerEvent) => {
    if (event.pointerType !== 'mouse') return
    aim(lookFromPointer(event.clientX, event.clientY, window.innerWidth, window.innerHeight))
  }
  const onLeave = (event: MouseEvent) => {
    if (!event.relatedTarget) aim({ x: 0, y: 0 })
  }
  let restBeta: number | undefined
  const onTilt = (event: DeviceOrientationEvent) => {
    if (event.beta === null) return
    restBeta ??= event.beta
    aim(lookFromTilt(event.gamma, event.beta, restBeta))
  }

  const finePointer = window.matchMedia('(hover: hover) and (pointer: fine)').matches
  if (finePointer) {
    window.addEventListener('pointermove', onPointer, { passive: true })
    document.addEventListener('mouseout', onLeave)
  } else {
    window.addEventListener('deviceorientation', onTilt)
  }

  return () => {
    window.removeEventListener('pointermove', onPointer)
    document.removeEventListener('mouseout', onLeave)
    window.removeEventListener('deviceorientation', onTilt)
    if (frame) cancelAnimationFrame(frame)
    root.style.removeProperty('--look-x')
    root.style.removeProperty('--look-y')
  }
}
