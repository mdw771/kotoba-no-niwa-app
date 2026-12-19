import { demo, Problem, ratings, uuid, type Deck, type Operation, type Schedule } from '../domain/model'
import { hydrate, instant } from '../domain/scheduler'
import { database, load } from './store'
import { exclusive } from '../sync/sync'

// Only recover pending reviews onto an existing, clean snapshot. Never import credentials,
// property mappings, archived content or an untrusted arbitrary Notion PATCH.
function validate(deck: Deck, raw: string) {
  const { source } = deck.connection
  if (source === demo || !deck.connection.synced) throw new Problem('source')
  if (deck.pending.length) throw new Problem('dirty')
  const data = JSON.parse(raw)
  if (data.schemaVersion !== 1 || !Array.isArray(data.decks)) throw new Problem('file')
  const matches = data.decks.filter((d: { source: string }) => d.source === source)
  if (matches.length !== 1) throw new Problem('source')
  const events = matches[0].pending
  if (!Array.isArray(events) || !events.length) throw new Problem('noEvents')
  const cards = new Map(deck.cards.map((c) => [c.id, c]))
  const seen = new Set(deck.history.map((e) => e.id))
  const items: Operation[] = []
  for (const op of events) {
    const c = cards.get(op.page)
    if (
      !c ||
      c.issue ||
      c.conflict ||
      c.missing ||
      op.status !== 'pending' ||
      op.source !== source ||
      op.base !== (c.local?.revision ?? 0) ||
      op.baseId !== (c.local?.lastId ?? '')
    )
      throw new Problem('stale')
    if (!op.result || seen.has(op.id) || op.id !== uuid(op.id)) throw new Problem('file')
    const { rating, lastId, count, revision, lapses, state, due, last } = op.result
    if (
      typeof state !== 'string' ||
      state.length > 10000 ||
      !ratings.includes(rating) ||
      lastId !== op.id ||
      revision !== op.base + 1
    )
      throw new Problem('file')
    const result: Schedule = {
      rating,
      lastId,
      count,
      revision,
      lapses,
      state,
      due: instant(due),
      last: instant(last),
    }
    hydrate(result, c.id)
    if ((c.local && c.local.last >= result.last) || Date.parse(last) > Date.now() + 300000)
      throw new Problem('clock')
    seen.add(op.id)
    items.push({
      source,
      id: op.id,
      page: c.id,
      base: op.base,
      baseId: op.baseId,
      result,
      status: 'pending',
      retries: 0,
    })
    cards.set(c.id, { ...c, local: result, due: result.due })
  }
  return { items, cards }
}
export async function preview(source: string, raw: string) {
  const { items } = validate(await load(source), raw)
  return { events: items.length, pages: new Set(items.map((o) => o.page)).size }
}
export async function recover(source: string, raw: string) {
  await exclusive(source, async () => {
    const db = await database
    const tx = db.transaction(['connections', 'outbox', 'history', 'cards'], 'readwrite')
    const connection = await tx.objectStore('connections').get(source)
    if (!connection) throw new Problem('source')
    const { items, cards } = validate(
      {
        connection,
        cards: await tx.objectStore('cards').index('source').getAll(source),
        history: await tx.objectStore('history').index('source').getAll(source),
        pending: await tx.objectStore('outbox').index('source').getAll(source),
      },
      raw,
    )
    for (const op of items) {
      await tx.objectStore('outbox').add(op)
      await tx
        .objectStore('history')
        .add({
          id: op.id,
          source,
          page: op.page,
          rating: op.result.rating,
          time: op.result.last,
          first: op.base === 0,
        })
    }
    for (const page of new Set(items.map((o) => o.page)))
      await tx.objectStore('cards').put(cards.get(page)!)
    await tx.done
  })
}
