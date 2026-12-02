import { describe, expect, it } from 'vitest'
import { OrderInput, ReservationInput, SubscriberInput, fieldErrors } from './schemas.js'

const RESERVATION = { night: '2026-12-04', time: '21:30', party: 2, name: 'Ines Duarte', phone: '+351 912 345 678' }
const ORDER = {
  pickup: '01:30',
  name: 'Ines Duarte',
  phone: '912 345 678',
  lines: [
    { kind: 'item', id: 'fog-line', qty: 2 },
    { kind: 'custom', brew: { beans: 'sidamo', roast: 'light', method: 'lungo', milk: 'oat', name: 'Small hours' }, qty: 1 },
  ],
}

/** The message zod gives for the first problem at a field, or undefined if the field is fine. */
function messageAt(result: { success: boolean; error?: { issues: { path: PropertyKey[]; message: string }[] } }, path: string): string | undefined {
  return result.error?.issues.find((issue) => issue.path.join('.') === path)?.message
}

describe('ReservationInput', () => {
  it('accepts a reservation and trims its text', () => {
    const parsed = ReservationInput.parse({ ...RESERVATION, name: '  Ines Duarte ', phone: ' +351 912 345 678  ' })
    expect(parsed).toEqual(RESERVATION)
  })

  it('refuses unknown fields, an email among them', () => {
    expect(ReservationInput.safeParse({ ...RESERVATION, admin: true }).success).toBe(false)
    expect(ReservationInput.safeParse({ ...RESERVATION, email: 'ines@example.com' }).success).toBe(false)
  })

  it('refuses an empty or missing phone number with a field message', () => {
    for (const phone of ['', '      ', undefined]) {
      const result = ReservationInput.safeParse({ ...RESERVATION, phone })
      expect(result.success).toBe(false)
      expect(messageAt(result, 'phone')).toMatch(/phone/i)
    }
  })

  it('refuses a phone number that is not one', () => {
    for (const phone of ['call me', '12345', '+++++++++', '1'.repeat(21), '912 345 678; drop table']) {
      expect(ReservationInput.safeParse({ ...RESERVATION, phone }).success, phone).toBe(false)
    }
    for (const phone of ['912345678', '+351 912-345-678', '(21) 123 4567']) {
      expect(ReservationInput.safeParse({ ...RESERVATION, phone }).success, phone).toBe(true)
    }
  })

  it('refuses an empty, over-long or control-character name', () => {
    expect(ReservationInput.safeParse({ ...RESERVATION, name: '   ' }).success).toBe(false)
    expect(ReservationInput.safeParse({ ...RESERVATION, name: 'a'.repeat(81) }).success).toBe(false)
    expect(ReservationInput.safeParse({ ...RESERVATION, name: 'a'.repeat(80) }).success).toBe(true)
    expect(ReservationInput.safeParse({ ...RESERVATION, name: 'Ines\u0000' }).success).toBe(false)
  })

  it('refuses invisible format characters in a name: bidi overrides and zero-width ones', () => {
    for (const name of ['Ines‮etraud', 'In​es', '⁦Ines⁩', 'In﻿es']) {
      expect(ReservationInput.safeParse({ ...RESERVATION, name }).success, JSON.stringify(name)).toBe(false)
    }
    const brew = { beans: 'harbour', roast: 'dark', method: 'espresso', milk: 'none', name: 'Small‮hours' }
    expect(OrderInput.safeParse({ ...ORDER, lines: [{ kind: 'custom', brew, qty: 1 }] }).success).toBe(false)
  })

  it('refuses a party outside 1 to 8, or not a whole number', () => {
    for (const party of [0, 9, 2.5, '2']) {
      expect(ReservationInput.safeParse({ ...RESERVATION, party }).success, String(party)).toBe(false)
    }
    expect(messageAt(ReservationInput.safeParse({ ...RESERVATION, party: 9 }), 'party')).toMatch(/8/)
  })

  it('refuses a night that is no calendar day and a time that is no time', () => {
    for (const night of ['2026-02-30', '2026-13-01', '4 December', '2026-12-04T21:30']) {
      expect(ReservationInput.safeParse({ ...RESERVATION, night }).success, night).toBe(false)
    }
    for (const time of ['24:00', '21:60', '9:30', '21:30:00']) {
      expect(ReservationInput.safeParse({ ...RESERVATION, time }).success, time).toBe(false)
    }
  })
})

describe('OrderInput', () => {
  it('accepts an order of menu items and brewed drinks', () => {
    expect(OrderInput.parse(ORDER)).toEqual(ORDER)
  })

  it('refuses unknown fields, a price or an email among them, at every level', () => {
    expect(OrderInput.safeParse({ ...ORDER, email: 'ines@example.com' }).success).toBe(false)
    expect(OrderInput.safeParse({ ...ORDER, total: 1 }).success).toBe(false)
    expect(OrderInput.safeParse({ ...ORDER, lines: [{ kind: 'item', id: 'fog-line', qty: 1, unitPrice: 1 }] }).success).toBe(false)
    const brew = { beans: 'harbour', roast: 'dark', method: 'espresso', milk: 'none', extra: 'shot' }
    expect(OrderInput.safeParse({ ...ORDER, lines: [{ kind: 'custom', brew, qty: 1 }] }).success).toBe(false)
  })

  it('refuses an empty contact', () => {
    expect(OrderInput.safeParse({ ...ORDER, phone: ' ' }).success).toBe(false)
    const noPhone: Record<string, unknown> = { ...ORDER }
    delete noPhone.phone
    expect(messageAt(OrderInput.safeParse(noPhone), 'phone')).toMatch(/phone/i)
  })

  it('refuses an empty order, too many lines, and quantities outside 1 to 20', () => {
    expect(OrderInput.safeParse({ ...ORDER, lines: [] }).success).toBe(false)
    const line = { kind: 'item', id: 'fog-line', qty: 1 }
    expect(OrderInput.safeParse({ ...ORDER, lines: Array.from({ length: 21 }, () => line) }).success).toBe(false)
    for (const qty of [0, 21, 1.5]) {
      expect(OrderInput.safeParse({ ...ORDER, lines: [{ ...line, qty }] }).success, String(qty)).toBe(false)
    }
  })

  it('refuses what the menu and the bar do not offer', () => {
    expect(OrderInput.safeParse({ ...ORDER, lines: [{ kind: 'item', id: 'flat-white', qty: 1 }] }).success).toBe(false)
    const brew = { beans: 'robusta', roast: 'dark', method: 'espresso', milk: 'none' }
    expect(OrderInput.safeParse({ ...ORDER, lines: [{ kind: 'custom', brew, qty: 1 }] }).success).toBe(false)
  })

  it('refuses an over-long name for a brewed drink, and a pickup that is no time', () => {
    const brew = { beans: 'harbour', roast: 'dark', method: 'espresso', milk: 'none', name: 'a'.repeat(61) }
    expect(OrderInput.safeParse({ ...ORDER, lines: [{ kind: 'custom', brew, qty: 1 }] }).success).toBe(false)
    expect(OrderInput.safeParse({ ...ORDER, pickup: '25:00' }).success).toBe(false)
  })
})

describe('SubscriberInput', () => {
  it('accepts an email address and trims it', () => {
    expect(SubscriberInput.parse({ email: '  ines@example.com ' })).toEqual({ email: 'ines@example.com' })
  })

  it('refuses an empty, malformed or over-long address with a field message', () => {
    for (const email of ['', '   ', 'ines', 'ines@', '@example.com', 'ines@example', `${'a'.repeat(245)}@example.com`]) {
      const result = SubscriberInput.safeParse({ email })
      expect(result.success, email).toBe(false)
      expect(messageAt(result, 'email')).toMatch(/email/i)
    }
  })

  it('refuses unknown fields', () => {
    expect(SubscriberInput.safeParse({ email: 'ines@example.com', name: 'Ines' }).success).toBe(false)
  })
})

describe('fieldErrors', () => {
  it('gives each field its first fixed message', () => {
    const result = ReservationInput.safeParse({ ...RESERVATION, party: 9, name: ' ', phone: '12' })
    expect(result.success).toBe(false)
    expect(fieldErrors(result.error!)).toEqual({
      party: 'Tables seat up to 8.',
      name: 'Tell us a name to put it under.',
      phone: 'That phone number does not look right: digits, spaces and + - ( ) only, 7 to 20 of them.',
    })
  })

  it('puts a problem inside an order line under lines', () => {
    const result = OrderInput.safeParse({ ...ORDER, lines: [{ kind: 'item', id: 'fog-line', qty: 21 }] })
    expect(fieldErrors(result.error!)).toEqual({ lines: 'At most 20 of one thing.' })
  })

  it('never names a field the visitor made up', () => {
    const result = SubscriberInput.safeParse({ email: 'ines@example.com', '<script>': 1 })
    expect(result.success).toBe(false)
    const fields = fieldErrors(result.error!)
    expect(fields).toEqual({})
    expect(JSON.stringify(fields)).not.toContain('script')
  })
})
