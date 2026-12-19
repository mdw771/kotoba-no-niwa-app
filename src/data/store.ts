import { openDB, type DBSchema } from 'idb'
import {
  demo,
  emptyDeck,
  Problem,
  eligible,
  type Card,
  type Connection,
  type Deck,
  type EventRecord,
  type Operation,
  type Rating,
  type Row,
} from '../domain/model'
import { equalSchedule, review } from '../domain/scheduler'
import { demoRows } from './demo'

interface Garden extends DBSchema {
  connections: { key: string; value: Connection }
  secrets: { key: string; value: string }
  cards: {
    key: [string, string]
    value: Card
    indexes: {
      source: string
      due: [string, string]
      kind: [string, string]
      status: [string, string]
      key: [string, string]
    }
  }
  outbox: { key: number; value: Operation; indexes: { source: string; op: [string, string] } }
  history: {
    key: [string, string]
    value: EventRecord
    indexes: { source: string; byTime: [string, string] }
  }
  locks: { key: string; value: { owner: string; expires: number } }
}
export const database = openDB<Garden>('kotoba-no-niwa', 2, {
  upgrade(db, oldVersion, _next, transaction) {
    if (oldVersion < 1) {
      db.createObjectStore('connections', { keyPath: 'source' })
      db.createObjectStore('secrets')
      db.createObjectStore('locks')
      const cards = db.createObjectStore('cards', { keyPath: ['source', 'id'] })
      cards.createIndex('source', 'source')
      for (const name of ['due', 'kind', 'status', 'key'] as const)
        cards.createIndex(name, ['source', name])
      const box = db.createObjectStore('outbox', { keyPath: 'sequence', autoIncrement: true })
      box.createIndex('source', 'source')
      box.createIndex('op', ['source', 'id'], { unique: true })
      db.createObjectStore('history', { keyPath: ['source', 'id'] }).createIndex('source', 'source')
    }
    if (oldVersion < 2) transaction.objectStore('history').createIndex('byTime', ['source', 'time'])
  },
})
export async function load(source: string): Promise<Deck> {
  const tx = (await database).transaction(['connections', 'cards', 'outbox', 'history'])
  const [connection, cards, pending, history] = await Promise.all([
    tx.objectStore('connections').get(source),
    tx.objectStore('cards').index('source').getAll(source),
    tx.objectStore('outbox').index('source').getAll(source),
    tx.objectStore('history').index('source').getAll(source),
  ])
  return { connection: connection ?? emptyDeck(source).connection, cards, pending, history }
}
export async function remember(source: string, secret?: string) {
  const db = await database
  if (secret) await db.put('secrets', secret, source)
  else await db.delete('secrets', source)
}
export async function seed(reset = false) {
  const tx = (await database).transaction(['connections', 'cards', 'history'], 'readwrite')
  if (!reset && (await tx.objectStore('connections').get(demo))) return
  const history = tx.objectStore('history')
  for (const key of await history.index('source').getAllKeys(demo)) await history.delete(key)
  for (const r of demoRows()) await tx.objectStore('cards').put({ ...r, local: null, due: '' })
  await tx.objectStore('connections').put({ source: demo, fields: {} })
  await tx.done
}
export async function rate(shown: Card, rating: Rating, now = new Date()) {
  const id = crypto.randomUUID()
  const { source } = shown
  const tx = (await database).transaction(['cards', 'outbox', 'history'], 'readwrite', {
    durability: 'strict',
  })
  const cards = tx.objectStore('cards')
  const c = await cards.get([source, shown.id])
  if (
    !c ||
    !eligible(c) ||
    c.local?.lastId !== shown.local?.lastId ||
    c.front !== shown.front ||
    c.back !== shown.back
  )
    throw new Problem('stale')
  const latest = await tx
    .objectStore('history')
    .index('byTime')
    .openCursor(IDBKeyRange.bound([source, ''], [source, 'Z']), 'prev')
  if (latest && Date.parse(latest.value.time) > +now) throw new Problem('clock')
  if (c.local && Date.parse(c.local.last) >= +now) throw new Problem('clock')
  if (c.local && Date.parse(c.due) > +now) throw new Problem('stale')
  const result = review(c.id, c.local, now, rating, id)
  const event = { source, page: c.id, id, rating, time: result.last, first: !c.local }
  await Promise.all([
    source !== demo &&
      tx
        .objectStore('outbox')
        .add({
          source,
          id,
          page: c.id,
          base: c.local?.revision ?? 0,
          baseId: c.local?.lastId ?? '',
          result,
          retries: 0,
          status: 'pending',
        }),
    cards.put({ ...c, local: result, due: result.due, remote: source === demo ? result : c.remote }),
    tx.objectStore('history').add(event),
    tx.done,
  ])
  return event
}
export async function merge(connection: Connection, rows: Row[]) {
  const { source } = connection
  if (
    source === demo ||
    rows.some((r) => r.source !== source) ||
    new Set(rows.map((r) => r.id)).size !== rows.length
  )
    throw new Problem('partial')
  const tx = (await database).transaction(['connections', 'cards', 'outbox'], 'readwrite')
  const cards = tx.objectStore('cards'),
    box = tx.objectStore('outbox')
  const previous = new Map((await cards.index('source').getAll(source)).map((c) => [c.id, c]))
  const pending = await box.index('source').getAll(source)
  const queues = new Map<string, Operation[]>()
  for (const op of pending) {
    const queue = queues.get(op.page) ?? []
    queue.push(op)
    queues.set(op.page, queue)
  }
  const keys = new Map<string, number>()
  for (const r of rows) if (r.key && !r.missing) keys.set(r.key, (keys.get(r.key) ?? 0) + 1)
  const blocked = new Set<string>()
  for (const row of rows) {
    const old = previous.get(row.id)
    previous.delete(row.id)
    const queue = queues.get(row.id) ?? []
    const head = queue[0]
    // A previous client may have rejected an already committed review.
    // Only acknowledge the head, never skip or rebase an unconfirmed event.
    const confirmed =
      head?.status === 'conflict' &&
      !row.issue &&
      !row.missing &&
      row.remote?.lastId === head.id &&
      equalSchedule(row.remote, head.result)
    if (confirmed) {
      await box.delete(head.sequence!)
      queue.shift()
      for (const op of queue) await box.put({ ...op, status: 'pending', error: undefined })
    }
    const waiting = queue.length > 0
    const local = waiting && old ? old.local : row.remote
    const conflict = waiting && !confirmed && !!(row.issue || row.missing || old?.conflict)
    if (conflict) blocked.add(row.id)
    await cards.put({
      ...row,
      local,
      conflict,
      due: local?.due ?? '',
      duplicate: (keys.get(row.key) ?? 0) > 1,
    })
  }
  for (const c of previous.values()) {
    if (queues.has(c.id)) {
      blocked.add(c.id)
      await cards.put({ ...c, missing: true, conflict: true })
    } else await cards.delete([source, c.id])
  }
  for (const op of pending) if (blocked.has(op.page)) await box.put({ ...op, status: 'conflict' })
  await tx.objectStore('connections').put({ ...connection, synced: new Date().toISOString() })
  await tx.done
}
export async function settle(
  op: Operation,
  mode: 'ack' | 'retry' | 'conflict',
  row?: Row,
  error?: string,
) {
  const tx = (await database).transaction(['cards', 'outbox'], 'readwrite')
  const cards = tx.objectStore('cards'),
    box = tx.objectStore('outbox')
  const c = await cards.get([op.source, op.page])
  if (!c || !op.sequence || !(await box.get(op.sequence))) throw new Problem('stale')
  if (mode === 'ack') {
    await box.delete(op.sequence)
    await cards.put({ ...c, ...row, remote: op.result })
  } else if (mode === 'retry') {
    await box.put({ ...op, retries: op.retries + 1, error })
  } else {
    await cards.put({ ...c, ...row, conflict: true })
    for (const o of await box.index('source').getAll(op.source))
      if (o.page === c.id) await box.put({ ...o, status: 'conflict', error })
  }
  await tx.done
}
export async function discard(shown: Card) {
  const tx = (await database).transaction(['cards', 'outbox', 'history'], 'readwrite', {
    durability: 'strict',
  })
  const cards = tx.objectStore('cards'),
    box = tx.objectStore('outbox')
  const c = await cards.get([shown.source, shown.id])
  if (
    !c?.conflict ||
    c.remote?.lastId !== shown.remote?.lastId ||
    c.local?.lastId !== shown.local?.lastId
  )
    throw new Problem('stale')
  for (const op of await box.index('source').getAll(c.source))
    if (op.page === c.id) {
      await box.delete(op.sequence!)
      await tx.objectStore('history').delete([op.source, op.id])
    }
  await cards.put({ ...c, local: c.remote, due: c.remote?.due ?? '', conflict: false })
  await tx.done
}
export async function archive() {
  const sources = await (await database).getAllKeys('connections')
  const decks = await Promise.all(
    sources.map(async (source) => {
      const { cards, pending, history } = await load(source)
      return { source, cards, pending, history }
    }),
  )
  return JSON.stringify({ schemaVersion: 1, exportedAt: new Date().toISOString(), decks }, null, 2)
}
