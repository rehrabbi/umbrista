import pg from 'pg'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { isCode } from '../../shared/codes'
import { MENU } from '../../shared/menu'
import { OrderInput } from '../../shared/schemas'
import { createTestDatabase, suiteName, testDatabaseUrl, type TestDatabase } from '../test-db'
import { insertOrder, priceOrder } from './orders'

const lines = (value: unknown) => OrderInput.shape.lines.parse(value)

describe('priceOrder', () => {
  it('prices menu items from the menu, never from the page', () => {
    const fogLine = MENU.find((item) => item.id === 'fog-line')!
    const priced = priceOrder(lines([{ kind: 'item', id: 'fog-line', qty: 2 }]))
    expect(priced).toEqual({
      lines: [{ itemId: 'fog-line', name: fogLine.name, options: null, qty: 2, unitPrice: fogLine.price }],
      total: fogLine.price * 2,
    })
  })

  it('prices a brewed drink from its options, and names it', () => {
    const brew = { beans: 'sidamo', roast: 'light', method: 'lungo', milk: 'oat' } as const
    const priced = priceOrder(
      lines([
        { kind: 'custom', brew: { ...brew, name: 'Small hours' }, qty: 1 },
        { kind: 'custom', brew, qty: 3 },
      ]),
    )
    // Lungo 3.00, Sidamo 0.60, light 0.00, oat milk 1.00.
    expect(priced.lines).toEqual([
      { itemId: 'custom', name: 'Small hours', options: { ...brew, name: 'Small hours' }, qty: 1, unitPrice: 460 },
      { itemId: 'custom', name: 'Sidamo lungo with oat milk', options: brew, qty: 3, unitPrice: 460 },
    ])
    expect(priced.total).toBe(460 * 4)
  })

  it('names a brewed drink from its options when the given name is blank', () => {
    const priced = priceOrder(lines([{ kind: 'custom', brew: { beans: 'harbour', roast: 'dark', method: 'espresso', milk: 'none', name: '  ' }, qty: 1 }]))
    expect(priced.lines[0]?.name).toBe('Harbour espresso')
    expect(priced.lines[0]?.options).toEqual({ beans: 'harbour', roast: 'dark', method: 'espresso', milk: 'none' })
  })

  it('refuses an item or an option the café does not offer', () => {
    expect(() => priceOrder([{ kind: 'item', id: 'free-coffee', qty: 1 }] as never)).toThrow(RangeError)
    const brew = { beans: 'gold', roast: 'light', method: 'lungo', milk: 'oat' }
    expect(() => priceOrder([{ kind: 'custom', brew, qty: 1 }] as never)).toThrow(RangeError)
  })
})

const url = testDatabaseUrl()

describe.skipIf(!url)(suiteName('insertOrder', url), () => {
  let db: TestDatabase
  let app: pg.Pool

  beforeAll(async () => {
    db = await createTestDatabase()
    app = new pg.Pool({ connectionString: db.url('umbrista_app'), max: 2 })
  }, 60_000)

  afterAll(async () => {
    await app?.end()
    await db?.drop()
  })

  it('stores the order, its lines and the server’s total, under a new code', async () => {
    const priced = priceOrder(
      lines([
        { kind: 'item', id: 'fog-line', qty: 2 },
        { kind: 'custom', brew: { beans: 'sidamo', roast: 'light', method: 'lungo', milk: 'oat', name: 'Small hours' }, qty: 1 },
      ]),
    )
    const client = await app.connect()
    let code: string
    try {
      await client.query('begin')
      code = await insertOrder(client, {
        night: '2026-12-01',
        pickupAt: new Date('2026-12-02T01:30:00Z'),
        name: 'Ines Duarte',
        phone: '912 345 678',
        ...priced,
      })
      await client.query('commit')
    } finally {
      client.release()
    }
    expect(isCode(code)).toBe(true)

    const { rows: orders } = await db.owner.query(
      `select code, to_char(night, 'YYYY-MM-DD') as night, pickup_at, name, phone, total, status from public.orders`,
    )
    expect(orders).toEqual([
      {
        code,
        night: '2026-12-01',
        pickup_at: new Date('2026-12-02T01:30:00Z'),
        name: 'Ines Duarte',
        phone: '912 345 678',
        total: 680 + 460,
        status: 'placed',
      },
    ])
    const { rows: stored } = await db.owner.query('select line, item_id, name, options, qty, unit_price from public.order_lines order by line')
    expect(stored).toEqual([
      { line: 1, item_id: 'fog-line', name: 'Fog Line', options: null, qty: 2, unit_price: 340 },
      {
        line: 2,
        item_id: 'custom',
        name: 'Small hours',
        options: { beans: 'sidamo', roast: 'light', method: 'lungo', milk: 'oat', name: 'Small hours' },
        qty: 1,
        unit_price: 460,
      },
    ])
  })
})
