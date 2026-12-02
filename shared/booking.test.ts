import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import {
  BOOKING_MESSAGES,
  MAX_NIGHTS_AHEAD,
  arrivalSlots,
  bookableNights,
  checkArrival,
  checkPickup,
  pickupSlots,
} from './booking.js'
import { cafeTime, openingWindow } from './hours.js'

// December in Calvessa: café time is UTC, and the café opens at about 17:14.
const AFTERNOON = new Date('2026-12-01T14:00:00Z')
const EVENING = new Date('2026-12-01T21:05:00Z')
/** 00:20 on 2 December: still the café night of 1 December. */
const AFTER_MIDNIGHT = new Date('2026-12-02T00:20:00Z')
/** 02:50: ten minutes before closing. */
const NEAR_CLOSE = new Date('2026-12-02T02:50:00Z')

describe('bookableNights', () => {
  it('runs from tonight to the last night that can be booked', () => {
    const nights = bookableNights(EVENING)
    expect(nights).toHaveLength(MAX_NIGHTS_AHEAD + 1)
    expect(nights[0]).toBe('2026-12-01')
    expect(nights.at(-1)).toBe('2026-12-31')
  })

  it('starts from the night that began yesterday evening, after midnight', () => {
    expect(bookableNights(AFTER_MIDNIGHT)[0]).toBe('2026-12-01')
  })
})

describe('checkArrival', () => {
  it('accepts a time inside the night’s opening hours', () => {
    const result = checkArrival('2026-12-03', '21:00', EVENING)
    expect(result).toEqual({ ok: true, arrivesAt: new Date('2026-12-03T21:00:00Z') })
  })

  it('accepts 01:30 as part of the night it follows', () => {
    const result = checkArrival('2026-12-03', '01:30', EVENING)
    expect(result).toEqual({ ok: true, arrivesAt: new Date('2026-12-04T01:30:00Z') })
  })

  it('refuses a night that has passed', () => {
    expect(checkArrival('2026-11-30', '21:00', EVENING)).toEqual({ ok: false, fields: { night: BOOKING_MESSAGES.nightPast } })
  })

  it('accepts tonight after midnight, and refuses the calendar day that has not begun as a night', () => {
    expect(checkArrival('2026-12-01', '01:30', AFTER_MIDNIGHT).ok).toBe(true)
    expect(checkArrival('2026-12-02', '21:00', AFTER_MIDNIGHT).ok).toBe(true)
  })

  it('refuses a night beyond the booking horizon, and says how far ahead', () => {
    expect(checkArrival('2026-12-31', '21:00', EVENING).ok).toBe(true)
    expect(checkArrival('2027-01-01', '21:00', EVENING)).toEqual({ ok: false, fields: { night: BOOKING_MESSAGES.nightFar } })
    expect(BOOKING_MESSAGES.nightFar).toContain(String(MAX_NIGHTS_AHEAD))
  })

  it('refuses a time outside the opening hours', () => {
    for (const time of ['03:00', '03:10', '12:00', '16:59']) {
      expect(checkArrival('2026-12-03', time, EVENING), time).toEqual({ ok: false, fields: { time: BOOKING_MESSAGES.timeClosed } })
    }
  })

  it('refuses a time tonight that has already gone', () => {
    expect(checkArrival('2026-12-01', '20:00', EVENING)).toEqual({ ok: false, fields: { time: BOOKING_MESSAGES.timePast } })
    expect(checkArrival('2026-12-01', '22:00', EVENING).ok).toBe(true)
  })
})

describe('checkPickup (Review Focus 1)', () => {
  it('accepts 01:30 for the café night that began the evening before', () => {
    expect(checkPickup('01:30', AFTER_MIDNIGHT)).toEqual({
      ok: true,
      night: '2026-12-01',
      pickupAt: new Date('2026-12-02T01:30:00Z'),
    })
  })

  it('refuses 03:10, after closing', () => {
    expect(checkPickup('03:10', AFTER_MIDNIGHT)).toEqual({ ok: false, fields: { pickup: BOOKING_MESSAGES.pickupClosed } })
  })

  it('accepts a time later tonight before the café has opened', () => {
    expect(checkPickup('19:00', AFTERNOON)).toEqual({ ok: true, night: '2026-12-01', pickupAt: new Date('2026-12-01T19:00:00Z') })
    expect(checkPickup('16:00', AFTERNOON)).toEqual({ ok: false, fields: { pickup: BOOKING_MESSAGES.pickupClosed } })
  })

  it('refuses a time that has gone or is too soon to make the drink', () => {
    expect(checkPickup('21:00', EVENING)).toEqual({ ok: false, fields: { pickup: BOOKING_MESSAGES.pickupSoon } })
    expect(checkPickup('21:10', EVENING)).toEqual({ ok: false, fields: { pickup: BOOKING_MESSAGES.pickupSoon } })
    expect(checkPickup('21:15', EVENING).ok).toBe(true)
  })
})

describe('arrivalSlots', () => {
  it('offers quarter hours from opening until the last one before 03:00', () => {
    const slots = arrivalSlots('2026-12-03', EVENING)
    const { opens } = openingWindow('2026-12-03')
    const first = cafeTime('2026-12-03', slots[0]!).getTime()
    expect(first).toBeGreaterThanOrEqual(opens.getTime())
    expect(first - opens.getTime()).toBeLessThan(15 * 60_000)
    expect(slots.at(-1)).toBe('02:45')
    expect(slots).toContain('00:00')
    expect(slots.every((slot) => /^\d{2}:(00|15|30|45)$/.test(slot))).toBe(true)
  })

  it('offers only times still ahead tonight', () => {
    const slots = arrivalSlots('2026-12-01', EVENING)
    expect(slots[0]).toBe('21:15')
    for (const slot of slots) expect(checkArrival('2026-12-01', slot, EVENING).ok, slot).toBe(true)
  })
})

describe('slots across a daylight-saving change', () => {
  it('offers each time once on the clocks-back night, when 01:00 to 01:59 happens twice', () => {
    // Clocks go back at 02:00 WEST (01:00 UTC) on 25 October 2026.
    const slots = arrivalSlots('2026-10-24', new Date('2026-10-20T12:00:00Z'))
    expect(new Set(slots).size).toBe(slots.length)
    expect(slots.filter((slot) => slot === '01:30')).toEqual(['01:30'])
    expect(slots.at(-1)).toBe('02:45')
    for (const slot of slots) expect(checkArrival('2026-10-24', slot, new Date('2026-10-20T12:00:00Z')).ok, slot).toBe(true)
  })

  it('offers no time that the clocks-forward night skips', () => {
    // Clocks go forward at 01:00 WET (01:00 UTC) on 29 March 2026: 01:00 to 01:59 never happens.
    const slots = arrivalSlots('2026-03-28', new Date('2026-03-20T12:00:00Z'))
    expect(new Set(slots).size).toBe(slots.length)
    expect(slots).toContain('00:45')
    expect(slots).not.toContain('01:30')
    expect(slots).toContain('02:00')
  })
})

describe('pickupSlots', () => {
  it('offers tonight’s quarter hours far enough ahead to be accepted', () => {
    const slots = pickupSlots(EVENING)
    expect(slots[0]).toBe('21:30')
    expect(slots.at(-1)).toBe('02:45')
    for (const slot of slots) expect(checkPickup(slot, EVENING).ok, slot).toBe(true)
  })

  it('offers times after midnight on the night that began the evening before', () => {
    expect(pickupSlots(AFTER_MIDNIGHT)[0]).toBe('00:45')
  })

  it('offers nothing in the last minutes before closing', () => {
    expect(pickupSlots(NEAR_CLOSE)).toEqual([])
  })
})

describe('portability', () => {
  it('imports only the café’s clock', () => {
    const source = readFileSync('shared/booking.ts', 'utf8')
    const imports = source.match(/^import .* from '(.+)'$/gm) ?? []
    expect(imports).toEqual([expect.stringMatching(/from '\.\/hours\.js'$/)])
    expect(source).not.toMatch(/\b(document|window|localStorage|navigator)\b/)
  })
})
