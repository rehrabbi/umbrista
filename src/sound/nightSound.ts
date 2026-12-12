/**
 * The night's sound (owner's word, 2026-12-12: immersive): made in the browser, so there are no
 * audio files. Soft rain on the window and the low tone of the room play all the time; now and
 * then the espresso machine hisses, and far off a tram rings its bell twice. The mix follows the
 * page (mixFor): more rain on Story, the tram nearer on Visit, the machine on the menu. It only
 * ever plays after the visitor turns it on (SoundToggle), fades in and out, and goes quiet while
 * the tab is hidden.
 */

/** How much of each sound, 0 to 1. */
export interface Mix {
  rain: number
  room: number
  machine: number
  tram: number
}

const MIXES: Record<string, Mix> = {
  '/': { rain: 0.7, room: 0.6, machine: 0.6, tram: 0.5 },
  '/story': { rain: 1, room: 0.5, machine: 0.3, tram: 0.3 },
  '/visit': { rain: 0.5, room: 0.3, machine: 0.1, tram: 1 },
  '/menu': { rain: 0.4, room: 0.7, machine: 1, tram: 0.2 },
  '/brew': { rain: 0.4, room: 0.7, machine: 1, tram: 0.2 },
  '/order': { rain: 0.4, room: 0.7, machine: 1, tram: 0.2 },
}

const QUIET: Mix = { rain: 0.6, room: 0.6, machine: 0.4, tram: 0.4 }

/** The mix for a page, by its path. */
export function mixFor(pathname: string): Mix {
  const path = pathname.length > 1 ? pathname.replace(/\/+$/, '') : pathname
  return MIXES[path] ?? QUIET
}

/**
 * Seconds until a sound comes again: about `base`, sooner the more of it the mix asks for,
 * never regular. Nothing for a sound the mix leaves out.
 */
export function nextGap(base: number, amount: number, random: number): number {
  if (!(amount > 0)) return Number.POSITIVE_INFINITY
  return (base * (0.6 + random * 0.8)) / Math.max(amount, 0.2)
}

export interface NightSound {
  /** Moves the mix to the page at this path. */
  setPlace(pathname: string): void
  /** Fades out and lets the sound go. */
  stop(): Promise<void>
}

/** White noise, a few seconds of it, to loop. */
function noiseBuffer(context: BaseAudioContext): AudioBuffer {
  const length = context.sampleRate * 4
  const buffer = context.createBuffer(1, length, context.sampleRate)
  const data = buffer.getChannelData(0)
  for (let index = 0; index < length; index += 1) data[index] = Math.random() * 2 - 1
  return buffer
}

/** Starts the night's sound on a context made during the visitor's gesture. */
export function startNightSound(context: AudioContext, pathname: string): NightSound {
  const now = () => context.currentTime
  const master = context.createGain()
  master.gain.value = 0
  master.connect(context.destination)
  master.gain.setTargetAtTime(0.9, now(), 0.8)

  const noise = noiseBuffer(context)
  const loop = () => {
    const source = context.createBufferSource()
    source.buffer = noise
    source.loop = true
    source.start()
    return source
  }

  // Rain on the glass: noise without its lows or its sharpest highs, breathing slowly.
  const rainGain = context.createGain()
  const rainLow = context.createBiquadFilter()
  rainLow.type = 'highpass'
  rainLow.frequency.value = 450
  const rainHigh = context.createBiquadFilter()
  rainHigh.type = 'lowpass'
  rainHigh.frequency.value = 5500
  loop().connect(rainLow).connect(rainHigh).connect(rainGain).connect(master)
  const breath = context.createOscillator()
  breath.frequency.value = 0.07
  const breathDepth = context.createGain()
  breathDepth.gain.value = 0.02
  breath.connect(breathDepth).connect(rainGain.gain)
  breath.start()

  // The room: a low, warm rumble.
  const roomGain = context.createGain()
  const roomLow = context.createBiquadFilter()
  roomLow.type = 'lowpass'
  roomLow.frequency.value = 170
  loop().connect(roomLow).connect(roomGain).connect(master)

  // Far off: everything distant goes through a soft echo, and loses its highs.
  const far = context.createBiquadFilter()
  far.type = 'lowpass'
  far.frequency.value = 2400
  const echo = context.createDelay(1)
  echo.delayTime.value = 0.27
  const echoBack = context.createGain()
  echoBack.gain.value = 0.32
  far.connect(master)
  far.connect(echo)
  echo.connect(echoBack).connect(echo)
  echoBack.connect(master)

  let mix = mixFor(pathname)
  const level = () => {
    rainGain.gain.setTargetAtTime(mix.rain * 0.09, now(), 1.2)
    roomGain.gain.setTargetAtTime(mix.room * 0.22, now(), 1.2)
  }
  level()

  /** The espresso machine: a swell of steam, held, then let go. */
  const hiss = () => {
    const source = loop()
    const band = context.createBiquadFilter()
    band.type = 'bandpass'
    band.frequency.value = 4200
    band.Q.value = 1.1
    const gain = context.createGain()
    const start = now()
    gain.gain.setValueAtTime(0, start)
    gain.gain.linearRampToValueAtTime(mix.machine * 0.05, start + 0.7)
    gain.gain.setValueAtTime(mix.machine * 0.05, start + 3)
    gain.gain.linearRampToValueAtTime(0, start + 4.6)
    source.connect(band).connect(gain).connect(master)
    source.stop(start + 4.8)
  }

  /** A tram bell, far down the hill, rung twice. */
  const bell = () => {
    for (const strike of [0, 0.38]) {
      const start = now() + strike
      for (const [frequency, weight] of [
        [1180, 1],
        [2950, 0.35],
        [4420, 0.15],
      ] as const) {
        const tone = context.createOscillator()
        tone.frequency.value = frequency
        const gain = context.createGain()
        gain.gain.setValueAtTime(0, start)
        gain.gain.linearRampToValueAtTime(mix.tram * 0.045 * weight, start + 0.01)
        gain.gain.exponentialRampToValueAtTime(0.0001, start + 1.9)
        tone.connect(gain).connect(far)
        tone.start(start)
        tone.stop(start + 2)
      }
    }
  }

  const timers = new Set<ReturnType<typeof setTimeout>>()
  const every = (base: number, sound: () => void, amount: () => number) => {
    const schedule = () => {
      const gap = nextGap(base, amount(), Math.random())
      const timer = setTimeout(
        () => {
          timers.delete(timer)
          if (Number.isFinite(gap) && context.state === 'running') sound()
          schedule()
        },
        Number.isFinite(gap) ? gap * 1000 : base * 1000,
      )
      timers.add(timer)
    }
    schedule()
  }
  every(26, hiss, () => mix.machine)
  every(48, bell, () => mix.tram)

  const onVisibility = () => {
    if (document.hidden) void context.suspend()
    else void context.resume()
  }
  document.addEventListener('visibilitychange', onVisibility)
  void context.resume()

  return {
    setPlace(next) {
      mix = mixFor(next)
      level()
    },
    async stop() {
      document.removeEventListener('visibilitychange', onVisibility)
      for (const timer of timers) clearTimeout(timer)
      timers.clear()
      master.gain.setTargetAtTime(0, now(), 0.25)
      await new Promise((resolve) => setTimeout(resolve, 900))
      await context.close()
    },
  }
}
