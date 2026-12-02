import { expect, it } from 'vitest'

/*
 * The schemas never make code from strings: the Content Security Policy refuses eval, and the
 * browser reports even a refused, caught attempt (shared/zod.ts).
 */

it('builds and checks the forms’ and the staff sign-in’s schemas without new Function', async () => {
  const made: unknown[][] = []
  const RealFunction = globalThis.Function
  globalThis.Function = new Proxy(RealFunction, {
    construct(target, args: unknown[]) {
      made.push(args)
      return Reflect.construct(target, args) as object
    },
    apply(target, self, args: unknown[]) {
      made.push(args)
      return Reflect.apply(target, self, args) as unknown
    },
  })
  try {
    const { ReservationInput, OrderInput, SubscriberInput } = await import('./schemas.js')
    const { LoginInput } = await import('./staff.js')
    for (const schema of [ReservationInput, OrderInput, SubscriberInput, LoginInput]) {
      schema.safeParse({})
      schema.safeParse({ email: 'someone@example.com', password: 'a password' })
    }
    expect(LoginInput.safeParse({ email: 'someone@example.com', password: 'a password' }).success).toBe(true)
  } finally {
    globalThis.Function = RealFunction
  }
  expect(made).toEqual([])
})
