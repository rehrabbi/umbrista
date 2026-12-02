import { describe, expect, it, vi } from 'vitest'
import { isCode } from '../../shared/codes.js'
import { withNewCode } from './codes.js'

const clash = () => Object.assign(new Error('duplicate key value violates unique constraint "orders_code_key"'), {
  code: '23505',
  constraint: 'orders_code_key',
})

describe('withNewCode', () => {
  it('stores the record under a new code and returns it', async () => {
    const client = { query: vi.fn().mockResolvedValue({ rows: [] }) }
    const insert = vi.fn().mockResolvedValue(undefined)
    const code = await withNewCode(client, insert)
    expect(isCode(code)).toBe(true)
    expect(insert).toHaveBeenCalledWith(code)
  })

  it('tries another code when the first is taken, undoing only the failed insert', async () => {
    const client = { query: vi.fn().mockResolvedValue({ rows: [] }) }
    const insert = vi.fn().mockRejectedValueOnce(clash()).mockResolvedValueOnce(undefined)
    const code = await withNewCode(client, insert)
    expect(insert).toHaveBeenCalledTimes(2)
    expect(insert.mock.calls[1]?.[0]).toBe(code)
    const statements = client.query.mock.calls.map((call) => String(call[0]))
    expect(statements).toEqual(['savepoint new_code', 'rollback to savepoint new_code', 'savepoint new_code', 'release savepoint new_code'])
  })

  it('passes on any other failure', async () => {
    const client = { query: vi.fn().mockResolvedValue({ rows: [] }) }
    const other = Object.assign(new Error('value too long'), { code: '22001' })
    await expect(withNewCode(client, vi.fn().mockRejectedValue(other))).rejects.toBe(other)
  })

  it('gives up after a few clashes in a row', async () => {
    const client = { query: vi.fn().mockResolvedValue({ rows: [] }) }
    const insert = vi.fn().mockRejectedValue(clash())
    await expect(withNewCode(client, insert)).rejects.toThrow(/free code/)
    expect(insert).toHaveBeenCalledTimes(5)
  })
})
