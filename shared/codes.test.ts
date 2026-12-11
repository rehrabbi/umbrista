import { describe, expect, it } from 'vitest'
import { CODE_ALPHABET, isCode, newCode } from './codes.js'

describe('newCode', () => {
  it('is UMB- and six characters from the alphabet', () => {
    expect(CODE_ALPHABET).toBe('23456789ABCDEFGHJKMNPQRSTVWXYZ')
    for (let i = 0; i < 200; i++) expect(newCode()).toMatch(/^UMB-[23456789ABCDEFGHJKMNPQRSTVWXYZ]{6}$/)
  })

  it('never uses a character that reads like another', () => {
    const codes = Array.from({ length: 500 }, () => newCode().slice(4)).join('')
    expect(codes).not.toMatch(/[01ILOU]/)
  })

  it('reaches every character of the alphabet', () => {
    const seen = new Set(Array.from({ length: 2000 }, () => newCode().slice(4)).join(''))
    expect(seen.size).toBe(CODE_ALPHABET.length)
  })

  it('is different each time', () => {
    const codes = new Set(Array.from({ length: 200 }, () => newCode()))
    expect(codes.size).toBe(200)
  })
})

describe('isCode', () => {
  it('accepts a code and refuses anything else', () => {
    expect(isCode(newCode())).toBe(true)
    expect(isCode('UMB-23456')).toBe(false)
    expect(isCode('UMB-2345O7')).toBe(false)
    expect(isCode('umb-234567')).toBe(false)
    expect(isCode(' UMB-234567')).toBe(false)
  })
})
