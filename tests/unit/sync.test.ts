import 'fake-indexeddb/auto'
import { it, expect, vi } from 'vitest'
import { MockRepository, demoRows } from '../../src/data/demo'
import { load, merge, rate, remember, archive, discard } from '../../src/data/store'
import { sync } from '../../src/sync/sync'
import { review } from '../../src/domain/scheduler'
import { Problem } from '../../src/domain/model'

async function setup() {
  const source = crypto.randomUUID()
  const connection = { source, fields: {} }
  const api = new MockRepository(
    source,
    demoRows().map((r) => ({ ...r, source, id: crypto.randomUUID() })),
  )
  await sync(api, connection)
  const { cards } = await load(source)
  return { api, connection, cards, source }
}
it('saves once even across tabs, chains absolute operations and reconciles lost replies', async () => {
  const { api, connection, cards, source } = await setup()
  const [a, b] = await Promise.allSettled([rate(cards[0], 'Again'), rate(cards[0], 'Good')])
  expect([a.status, b.status]).toEqual(['fulfilled', 'rejected'])
  const next = (await load(source)).cards[0]
  await rate(next, 'Good', new Date(next.due))
  const write = api.write.bind(api)
  const spy = vi.spyOn(api, 'write').mockImplementationOnce(async (...args) => {
    await write(...args)
    throw new Problem('network')
  })
  await sync(api, connection)
  expect(spy).toHaveBeenCalledTimes(2)
  expect((await api.get(next.id)).remote?.count).toBe(2)
  expect((await load(source)).pending).toHaveLength(0)
})
it('keeps pending and cache on partial pulls, isolates sources and exports without secrets', async () => {
  const { api, connection, cards, source } = await setup()
  await rate(cards[0], 'Hard')
  await remember(source, 'test-only-value')
  api.snapshot = async () => {
    throw new Problem('partial')
  }
  await expect(sync(api, connection)).rejects.toThrow('partial')
  expect((await load(source)).cards.length).toBe(5)
  await expect(sync(api, { ...connection, source: 'different' })).rejects.toThrow('source')
  const dump = await archive()
  expect(dump).not.toContain('test-only-value')
  expect(
    JSON.parse(dump).decks.find((d: { source: string }) => d.source === source).pending[0].result.rating,
  ).toBe('Hard')
})
it('blocks conflicting predecessors and removed rows, merges content and flushes unrelated cards', async () => {
  const { api, connection, cards, source } = await setup()
  for (const c of cards.slice(0, 3)) await rate(c, 'Again')
  const first = (await load(source)).cards[0]
  await rate(first, 'Hard', new Date(first.due))
  await api.write(first.id, review(first.id, null, new Date(), 'Good', crypto.randomUUID()))
  api.rows = api.rows.filter((r) => r.id !== cards[1].id).map((r) => ({ ...r, name: 'edited' }))
  await sync(api, connection)
  const deck = await load(source)
  expect(deck.pending).toHaveLength(3)
  expect(deck.pending.every((o) => o.status === 'conflict')).toBe(true)
  expect(deck.cards[0].name).toBe('edited')
  expect(deck.cards[0].local?.count).toBe(2)
  expect(deck.cards[1].missing).toBe(true)
  expect(deck.cards[2].remote?.rating).toBe('Again')
  await discard(deck.cards[0])
  expect((await load(source)).cards[0].local?.rating).toBe('Good')
})
it('preserves an ambiguous write until readback succeeds and never posts it twice', async () => {
  const { source, connection, api, cards } = await setup()
  await rate(cards[0], 'Again')
  const write = api.write.bind(api)
  const spy = vi.spyOn(api, 'write').mockImplementationOnce(async (...args) => {
    await write(...args)
    vi.spyOn(api, 'get').mockRejectedValueOnce(new Problem('network'))
    throw new Problem('network')
  })
  await expect(sync(api, connection)).rejects.toThrow('network')
  expect((await load(source)).pending[0].retries).toBe(1)
  await sync(api, connection)
  expect(spy).toHaveBeenCalledOnce()
})
it('clears an old false conflict only for the exact confirmed review, without rewriting history', async () => {
  const { api, connection, source, cards } = await setup()
  const event = await rate(cards[0], 'Good')
  const other = await rate(cards[1], 'Good')
  const [op, different] = (await load(source)).pending
  await api.write(op.page, op.result)
  await api.write(
    different.page,
    review(different.page, null, new Date(other.time), 'Good', crypto.randomUUID()),
  )
  const write = vi.spyOn(api, 'write')
  await merge(
    connection,
    api.rows.map((r) => ({ ...r, issue: 'state', remote: null, rawSchedule: 'invalid' })),
  )
  expect((await load(source)).pending.map((o) => o.status)).toEqual(['conflict', 'conflict'])
  await sync(api, connection)
  await sync(api, connection)
  const deck = await load(source)
  expect(deck.cards[0]).toMatchObject({ local: op.result, remote: op.result, conflict: false })
  expect(deck.cards[0].issue).toBeUndefined()
  expect(deck.cards[0].rawSchedule).toBeUndefined()
  expect(deck.history).toHaveLength(2)
  expect(deck.history).toContainEqual(event)
  expect(deck.cards[1].conflict).toBe(true)
  expect(deck.pending).toMatchObject([{ id: different.id, status: 'conflict' }])
  expect(write).not.toHaveBeenCalled()
})
it('resumes a blocked chain only after the first review is confirmed', async () => {
  const { api, connection, source, cards } = await setup()
  await rate(cards[0], 'Again')
  const first = (await load(source)).cards[0]
  await rate(first, 'Good', new Date(first.due))
  const [head, tail] = (await load(source)).pending
  await merge(
    connection,
    api.rows.filter((r) => r.id !== first.id),
  )
  const write = vi.spyOn(api, 'write')
  await sync(api, connection)
  expect(write).not.toHaveBeenCalled()
  expect((await load(source)).pending).toHaveLength(2)
  api.rows.find((r) => r.id === first.id)!.remote = head.result
  await sync(api, connection)
  expect(write).toHaveBeenCalledTimes(1)
  expect(write).toHaveBeenCalledWith(first.id, tail.result)
  const deck = await load(source)
  expect(deck.cards[0]).toMatchObject({ conflict: false, local: tail.result, remote: tail.result })
  expect(deck.pending).toHaveLength(0)
  expect(deck.history).toHaveLength(2)
})
it('reports duplicate keys', async () => {
  const { source, connection, api } = await setup()
  api.rows[0].key = api.rows[1].key
  await merge(connection, api.rows)
  expect((await load(source)).cards.filter((c) => c.duplicate)).toHaveLength(2)
})

import { preview, recover } from '../../src/data/recovery'
import { database } from '../../src/data/store'
it('previews local recovery, rejects mismatches, refuses to overwrite and preserves the original operation', async () => {
  const { source, cards, connection, api } = await setup()
  const event = await rate(cards[0], 'Again')
  const raw = await archive()
  await expect(preview(source, raw)).rejects.toThrow('dirty')
  const db = await database
  await db.delete('outbox', (await load(source)).pending[0].sequence!)
  await db.delete('history', [source, event.id])
  await merge(connection, api.rows)
  await expect(preview(source, raw.replaceAll(source, 'other'))).rejects.toThrow('source')
  expect(await preview(source, raw)).toEqual({ events: 1, pages: 1 })
  await recover(source, raw)
  expect((await load(source)).pending[0].id).toBe(event.id)
  expect((await api.get(cards[0].id)).remote).toBe(null)
  await expect(recover(source, raw)).rejects.toThrow('dirty')
})
