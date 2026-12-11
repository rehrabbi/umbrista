/*
 * Order and reservation codes, read aloud at the counter: "UMB-" and six characters from an
 * alphabet without the look-alikes (no 0 or O, 1, I or L, and no U). Shared by the page and the
 * server, so it only uses the Web Crypto API that both have.
 */

export const CODE_ALPHABET = '23456789ABCDEFGHJKMNPQRSTVWXYZ'

const LENGTH = 6
const PATTERN = new RegExp(`^UMB-[${CODE_ALPHABET}]{${LENGTH}}$`)

/**
 * The largest multiple of the alphabet's length that fits in a byte. A byte at or above it is
 * thrown away, so every character is equally likely (a plain `byte % 30` would favour the first
 * sixteen characters).
 */
const UNBIASED = 256 - (256 % CODE_ALPHABET.length)

/** A new code such as `UMB-7KQ2XD`, from a cryptographic random source. */
export function newCode(): string {
  let code = ''
  while (code.length < LENGTH) {
    for (const byte of crypto.getRandomValues(new Uint8Array(LENGTH * 2))) {
      if (byte >= UNBIASED) continue
      code += CODE_ALPHABET[byte % CODE_ALPHABET.length]
      if (code.length === LENGTH) break
    }
  }
  return `UMB-${code}`
}

/** Whether a string is exactly a code, as `newCode` makes them. */
export function isCode(value: string): boolean {
  return PATTERN.test(value)
}
