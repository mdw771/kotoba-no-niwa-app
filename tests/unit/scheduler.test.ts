import { it, expect } from 'vitest'
import { queue, emptyDeck, ratings, type Card } from '../../src/domain/model'
import { review, hydrate, intervals } from '../../src/domain/scheduler'
const now = new Date(2026, 4, 2, 0, 0, 0)
const page = crypto.randomUUID()
const good = review(page, null, now, 'Good', crypto.randomUUID())
it.each(ratings)('hydrates and previews %s', (rating) => {
  const s = review(page, null, now, rating, crypto.randomUUID())
  expect(+hydrate(s, page).dueAt - +now).toBe(intervals(page, null, now)[ratings.indexOf(rating)])
  expect(s.lapses).toBe(0)
})
it('distinguishes learning and lapse, rejects malformed and backward states', () => {
  const lapse = review(page, good, new Date(good.due), 'Again', crypto.randomUUID())
  expect(hydrate(lapse, page).state).toBe(3)
  expect(lapse.lapses).toBe(1)
  for (const bad of [
    { count: 2 },
    { state: '{}' },
    { rating: 'Again' as const },
    { state: good.state.replace('stability', 'foo') },
  ])
    expect(() => hydrate({ ...good, ...bad }, page)).toThrow()
  expect(() => review(page, good, now, 'Good', crypto.randomUUID())).toThrow('clock')
})
it('uses local midnight, prioritizes due, excludes unavailable cards', () => {
  const deck = emptyDeck(page)
  const c = { id: page, status: 'Active', local: null, added: now.toISOString() } as Card
  deck.cards = [
    c,
    { ...c, issue: 'state' },
    { ...c, missing: true },
    { ...c, status: 'Suspended' },
    { ...c, id: '2', due: good.due, local: { ...good, last: new Date(+now - 1).toISOString() } },
  ]
  deck.history = [
    {
      source: page,
      page,
      id: page,
      first: true,
      rating: 'Easy',
      time: new Date(+now - 1).toISOString(),
    },
  ]
  expect(queue(deck, now, 1).items).toEqual([c])
  expect(queue(deck, new Date(good.due), 1).items[0].id).toBe('2')
})
