export const types = ['Vocabulary', 'Grammar', 'Contrast', 'Mistake'] as const
export const levels = ['N5', 'N4', 'N3', 'N2', 'N1', 'Unclassified'] as const
export const ratings = ['Again', 'Hard', 'Good', 'Easy'] as const
export type Rating = (typeof ratings)[number]
export type Kind = (typeof types)[number]
export type Lang = 'zh' | 'en'
export const demo = 'demo'

export interface Schedule {
  revision: number
  lastId: string
  due: string
  last: string
  rating: Rating
  count: number
  lapses: number
  state: string
}
export interface Row {
  source: string
  id: string
  added: string
  edited: string
  name: string
  key: string
  kind: Kind
  front: string
  back: string
  reading: string
  explanation: string
  example: string
  translation: string
  mistake: string
  tags: string[]
  level: string
  lesson: string
  status: 'Active' | 'Suspended'
  remote: Schedule | null
  issue?: string
  rawSchedule?: string
  missing?: boolean
}
export interface Card extends Row {
  local: Schedule | null
  conflict?: boolean
  duplicate?: boolean
  due: string
}
export interface Operation {
  source: string
  id: string
  page: string
  base: number
  baseId: string
  result: Schedule
  sequence?: number
  retries: number
  status: 'pending' | 'conflict'
  error?: string
}
export interface EventRecord {
  source: string
  id: string
  page: string
  time: string
  rating: Rating
  first: boolean
}
export interface Connection {
  source: string
  fields: Record<string, string>
  synced?: string
}
export interface Deck {
  connection: Connection
  cards: Card[]
  pending: Operation[]
  history: EventRecord[]
}
export const emptyDeck = (source: string): Deck => ({
  connection: { source, fields: {} },
  cards: [],
  pending: [],
  history: [],
})
export class Problem extends Error {
  constructor(
    public code: string,
    public detail = '',
  ) {
    super(code)
  }
}
export function problem(error: unknown, fallback = 'storage') {
  return error instanceof Problem ? error : new Problem(fallback)
}
export function uuid(input: string) {
  const id = input.trim().replaceAll('-', '').toLowerCase()
  if (!/^[0-9a-f]{32}$/.test(id)) throw new Problem('badId')
  return [id.slice(0, 8), id.slice(8, 12), id.slice(12, 16), id.slice(16, 20), id.slice(20)].join('-')
}
export function sameDay(a: Date, b: Date) {
  return (
    a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate()
  )
}
export function eligible(c: Card) {
  return !c.issue && !c.conflict && !c.missing && c.status === 'Active'
}
export function queue(deck: Deck, now: Date, limit: number) {
  const today = deck.history.filter((h) => sameDay(new Date(h.time), now))
  const started = new Set(today.filter((h) => h.first).map((h) => h.page))
  const active = deck.cards.filter(eligible)
  // Include cards first studied on another device today when their first event is still visible.
  for (const c of active)
    if (c.local?.count === 1 && sameDay(new Date(c.local.last), now)) started.add(c.id)
  const due = active
    .filter((c) => c.local && Date.parse(c.due) <= +now)
    .sort((a, b) => a.due.localeCompare(b.due))
  const fresh = active
    .filter((c) => !c.local)
    .sort((a, b) => a.added.localeCompare(b.added))
    .slice(0, Math.max(0, limit - started.size))
  return { due, fresh, today, items: [...due, ...fresh] }
}
