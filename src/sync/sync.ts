import { demo, Problem, problem, type Connection, type Operation, type Row } from '../domain/model'
import { equalSchedule } from '../domain/scheduler'
import { database, merge, load, settle } from '../data/store'
import type { Repository } from '../data/notion'

// The read/check/write is serialized on this origin, but Notion has no cross-device CAS.
export async function exclusive<T>(source: string, work: () => Promise<T>) {
  const name = 'kotoba-sync-' + source
  if (globalThis.navigator?.locks) return navigator.locks.request(name, work)
  const db = await database,
    owner = crypto.randomUUID()
  async function claim() {
    const tx = db.transaction('locks', 'readwrite')
    const lock = await tx.store.get(name)
    if (lock && lock.owner !== owner && lock.expires > Date.now()) throw new Problem('busy')
    await tx.store.put({ owner, expires: Date.now() + 180000 }, name)
    await tx.done
  }
  await claim()
  const pulse = setInterval(() => void claim().catch(() => clearInterval(pulse)), 30000)
  try {
    return await work()
  } finally {
    clearInterval(pulse)
    const tx = db.transaction('locks', 'readwrite')
    if ((await tx.store.get(name))?.owner === owner) await tx.store.delete(name)
    await tx.done
  }
}
const matches = (r: Row, op: Operation) =>
  r.id === op.page &&
  r.source === op.source &&
  !r.issue &&
  !r.missing &&
  equalSchedule(r.remote, op.result)
async function flush(api: Repository, op: Operation) {
  let remote = await api.get(op.page)
  if (matches(remote, op)) return settle(op, 'ack', remote)
  if (remote.id !== op.page || remote.source !== op.source) throw new Problem('source')
  if (
    remote.issue ||
    remote.missing ||
    (remote.remote?.revision ?? 0) !== op.base ||
    (remote.remote?.lastId ?? '') !== op.baseId
  )
    return settle(op, 'conflict', remote)
  try {
    const reply = await api.write(op.page, op.result)
    if (matches(reply, op)) return await settle(op, 'ack', reply)
  } catch (error) {
    if (!['service', 'network'].includes(problem(error, 'network').code)) throw error
  }
  // A lost response may still mean a successful commit. Never replay before checking.
  remote = await api.get(op.page)
  if (matches(remote, op)) return settle(op, 'ack', remote)
  if (remote.id !== op.page || remote.source !== op.source) throw new Problem('source')
  if (
    !remote.issue &&
    !remote.missing &&
    (remote.remote?.revision ?? 0) === op.base &&
    (remote.remote?.lastId ?? '') === op.baseId
  )
    throw new Problem('network')
  await settle(op, 'conflict', remote)
}
export async function sync(api: Repository, connection: Connection, pull = true) {
  const { source } = connection
  if (source === demo || source !== api.source) throw new Problem('source')
  return exclusive(source, async () => {
    if (pull) await merge(connection, await api.snapshot())
    const blocked = new Set<string>()
    let failure: Problem | undefined
    for (const op of (await load(source)).pending) {
      if (op.status === 'conflict' || blocked.has(op.page)) continue
      try {
        await flush(api, op)
        if ((await (await database).get('outbox', op.sequence!))?.status === 'conflict')
          blocked.add(op.page)
      } catch (error) {
        failure = problem(error, 'network')
        blocked.add(op.page)
        await settle(op, failure.code === 'notFound' ? 'conflict' : 'retry', undefined, failure.code)
        if (['auth', 'rateLimit', 'network', 'blocks', 'service'].includes(failure.code)) break
      }
    }
    if (failure) throw failure
  })
}
