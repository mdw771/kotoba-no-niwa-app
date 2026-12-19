import { DefaultScheduler, type Grade } from 'ts-fsrs'
import { Problem, ratings, uuid, type Schedule, type Rating } from './model'

const engine = await DefaultScheduler({ version: 'FSRS-7', desiredRetention: 0.9, enableFuzz: false })
const version = { schemaVersion: 1, scheduler: 'ts-fsrs@6.0.1', config: 'FSRS-7/default/0.90/no-fuzz' }
export function instant(value: string) {
  if (
    typeof value !== 'string' ||
    !/^\d{4}-\d\d-\d\dT\d\d:\d\d(:\d\d(\.\d+)?)?(Z|[+-]\d\d:\d\d)$/.test(value) ||
    !Number.isFinite(Date.parse(value))
  )
    throw new Problem('state')
  const calendar = value.slice(0, 10)
  if (new Date(calendar).toISOString().slice(0, 10) !== calendar) throw new Problem('state')
  return new Date(value).toISOString()
}

export function hydrate(
  s: Schedule,
  page: string,
  matchesTime = (value: string, exact: string) => value === exact,
) {
  const env = JSON.parse(s.state)
  if (
    env?.schemaVersion !== version.schemaVersion ||
    env.scheduler !== version.scheduler ||
    env.config !== version.config
  )
    throw new Problem('version')
  const raw = env.card
  const card: ReturnType<typeof engine.newCard> = {
    ...raw,
    dueAt: new Date(instant(raw.dueAt)),
    lastReviewAt: new Date(instant(raw.lastReviewAt)),
  }
  if (
    !ratings.includes(s.rating) ||
    s.rating !== env.rating ||
    env.id !== s.lastId ||
    uuid(s.lastId) !== s.lastId ||
    card.cardId !== page ||
    card.reps !== s.count ||
    card.lapses !== s.lapses ||
    s.revision !== s.count ||
    env.revision !== s.revision ||
    !Number.isSafeInteger(s.count) ||
    s.count < 1 ||
    !Number.isSafeInteger(s.lapses) ||
    s.lapses < 0 ||
    s.lapses >= s.count ||
    !card.lastReviewAt ||
    card.dueAt <= card.lastReviewAt ||
    !matchesTime(instant(s.due), card.dueAt.toISOString()) ||
    !matchesTime(instant(s.last), card.lastReviewAt.toISOString()) ||
    ![card.stability, card.stabilityFast, card.difficulty].every((n) => n > 0 && Number.isFinite(n)) ||
    !Number.isInteger(card.learningStep) ||
    card.learningStep < 0 ||
    card.learningStep > 1 ||
    card.difficulty > 10 ||
    card.difficulty < 1 ||
    card.scheduleStatus !== ['', 'learning', 'review', 'learning'][card.state] ||
    ![1, 2, 3].includes(card.state) ||
    !Number.isFinite(card.scheduledDays) ||
    card.scheduledDays <= 0
  )
    throw new Problem('state')
  return card
}
function input(page: string, previous: Schedule | null, now: Date) {
  if (
    !Number.isFinite(+now) ||
    now.getUTCFullYear() < 2000 ||
    now.getUTCFullYear() > 2200 ||
    (previous && +now <= Date.parse(previous.last))
  )
    throw new Problem('clock')
  return previous ? hydrate(previous, page) : engine.newCard({ now, cardId: page })
}
export function intervals(page: string, previous: Schedule | null, now: Date) {
  const card = input(page, previous, now)
  return [...engine.preview({ now, card })].map((p) => +p.card.dueAt - +now)
}
export function review(
  page: string,
  previous: Schedule | null,
  now: Date,
  rating: Rating,
  id: string,
): Schedule {
  const grade = (ratings.indexOf(rating) + 1) as Grade
  const { card } = engine.review({ now, card: input(page, previous, now), grade })
  const revision = (previous?.revision ?? 0) + 1
  const result = {
    revision,
    lastId: id,
    due: card.dueAt.toISOString(),
    last: now.toISOString(),
    rating,
    count: card.reps,
    lapses: card.lapses,
    state: JSON.stringify({ ...version, id, revision, rating, card }),
  }
  hydrate(result, page)
  return result
}
export function equalSchedule(a: Schedule | null, b: Schedule | null) {
  if (!a || !b) return a === b
  return (Object.keys(a) as (keyof Schedule)[]).every((k) => a[k] === b[k])
}
