import { useCallback, useEffect, useRef, useState } from 'react'
import type { NightSound } from './nightSound'

/** Where the visitor's choice is kept: only the word "on", nothing about them. */
const KEY = 'umbrista-sound'

function remembered(): boolean {
  try {
    return window.localStorage.getItem(KEY) === 'on'
  } catch {
    return false
  }
}

function remember(on: boolean): void {
  try {
    if (on) window.localStorage.setItem(KEY, 'on')
    else window.localStorage.removeItem(KEY)
  } catch {
    // A browser that keeps nothing simply forgets the choice.
  }
}

type AudioContextClass = typeof AudioContext

function audioContextClass(): AudioContextClass | undefined {
  return window.AudioContext ?? (window as Window & { webkitAudioContext?: AudioContextClass }).webkitAudioContext
}

/**
 * The night's sound (nightSound.ts), off until the visitor turns it on, and remembered. A browser
 * lets a page make sound only after a gesture, so the sound starts inside the press that turns it
 * on; when it was left on last time, it starts at the visitor's first press or key on this visit.
 * Its code comes only then. The mix follows `pathname`.
 */
export function useNightSound(pathname: string): { on: boolean; toggle: () => void } {
  const [on, setOn] = useState(remembered)
  const context = useRef<AudioContext | null>(null)
  const sound = useRef<Promise<NightSound> | null>(null)
  const place = useRef(pathname)

  const begin = useCallback(() => {
    if (context.current) return
    const Context = audioContextClass()
    if (!Context) return
    const made = new Context()
    context.current = made
    sound.current = import('./nightSound').then(({ startNightSound }) => startNightSound(made, place.current))
  }, [])

  const end = useCallback(() => {
    const playing = sound.current
    context.current = null
    sound.current = null
    void playing?.then((night) => night.stop()).catch(() => {})
  }, [])

  const toggle = useCallback(() => {
    setOn((was) => {
      remember(!was)
      return !was
    })
    if (context.current) end()
    else begin()
  }, [begin, end])

  // Left on last time: wait for the visitor's first gesture on this visit.
  useEffect(() => {
    if (!on || context.current) return
    const start = () => begin()
    window.addEventListener('pointerdown', start, { once: true })
    window.addEventListener('keydown', start, { once: true })
    return () => {
      window.removeEventListener('pointerdown', start)
      window.removeEventListener('keydown', start)
    }
  }, [on, begin])

  useEffect(() => {
    place.current = pathname
    void sound.current?.then((night) => night.setPlace(pathname))
  }, [pathname])

  useEffect(() => end, [end])

  return { on, toggle }
}
