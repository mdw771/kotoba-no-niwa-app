import {
  types,
  levels,
  ratings,
  uuid,
  Problem,
  type Row,
  type Schedule,
  type Kind,
  type Rating,
} from '../domain/model'
import { hydrate } from '../domain/scheduler'

export const schema: Record<string, string> = {
  Name: 'title',
  Key: 'rich_text',
  Type: 'select',
  Front: 'rich_text',
  Back: 'rich_text',
  Reading: 'rich_text',
  Explanation: 'rich_text',
  Example: 'rich_text',
  Translation: 'rich_text',
  'Error Note': 'rich_text',
  Tags: 'multi_select',
  JLPT: 'select',
  'Source Date': 'date',
  Status: 'select',
  Added: 'created_time',
  'Next Review': 'date',
  'Last Reviewed': 'date',
  'Last Rating': 'select',
  'Review Count': 'number',
  Lapses: 'number',
  'SRS State': 'rich_text',
  'Review Revision': 'number',
  'Last Review ID': 'rich_text',
}
export const enums: Record<string, readonly string[]> = {
  Type: types,
  JLPT: levels,
  Status: ['Active', 'Suspended'],
  'Last Rating': ratings,
}
type Fields = Record<string, string>
type Option = { name: string }
type Run = { plain_text?: string; text?: { content: string } }
type Property = {
  id: string
  type: string
  select?: Option & { options?: Option[] }
  title?: Run[]
  rich_text?: Run[]
  date?: { start: string }
  multi_select?: Option[]
  number?: number
  created_time?: string
}
type Properties = Record<string, Property>
export interface Page {
  id: string
  parent: { data_source_id: string }
  properties: Properties
  created_time: string
  last_edited_time: string
  in_trash?: boolean
  archived?: boolean
}
export function checkSchema(props: Properties) {
  const fields: Fields = {},
    issues: string[] = []
  for (const [name, type] of Object.entries(schema)) {
    const p = props?.[name]
    if (!p?.id || p.type !== type) issues.push(name + ' (' + type + ')')
    else {
      fields[name] = p.id
      for (const label of enums[name] ?? [])
        if (!p.select?.options?.some((o) => o.name === label)) issues.push(name + ' → ' + label)
    }
  }
  if (issues.length) throw new Problem('schema', issues.join(', '))
  return fields
}
function runs(value: string) {
  const chars = Array.from(value)
  const parts = []
  for (let i = 0; i < chars.length;) {
    let content = ''
    while (i < chars.length && content.length + chars[i].length <= 2000) content += chars[i++]
    parts.push({ type: 'text', text: { content } })
  }
  if (parts.length > 100) throw new Problem('tooLarge')
  return { rich_text: parts }
}
export function patch(s: Schedule, fields: Fields) {
  const properties = {
    [fields['Next Review']]: { date: { start: s.due } },
    [fields['Last Reviewed']]: { date: { start: s.last } },
    [fields['Review Count']]: { number: s.count },
    [fields.Lapses]: { number: s.lapses },
    [fields['Review Revision']]: { number: s.revision },
    [fields['Last Rating']]: { select: { name: s.rating } },
    [fields['SRS State']]: runs(s.state),
    [fields['Last Review ID']]: runs(s.lastId),
  }
  if (Object.keys(properties).length !== 8 || Object.hasOwn(properties, 'undefined'))
    throw new Problem('schema')
  if (new Blob([JSON.stringify(properties)]).size > 495000) throw new Problem('tooLarge')
  return { properties }
}
// Notion may drop seconds and milliseconds from date properties. Both inputs
// are normalized UTC instants. Never accept an arbitrary shift within a minute.
function matchesNotionDate(value: string, exact: string) {
  return value === exact || value === exact.slice(0, 16) + ':00.000Z'
}
export function decode(p: Page, source: string, fields: Fields): Row {
  const id = uuid(p.id)
  if (!p.parent?.data_source_id || uuid(p.parent.data_source_id) !== source || !p.properties)
    throw new Problem('source')
  const byId = new Map(Object.values(p.properties).map((v) => [v.id, v]))
  const props: Properties = {}
  const invalid = new Set<string>()
  for (const name of Object.keys(schema)) {
    const v = byId.get(fields[name])
    if (!v || v.type !== schema[name]) invalid.add(name)
    if (v) props[name] = v
  }
  const text = (key: string) => {
    const parts = props[key]?.rich_text ?? props[key]?.title
    if (!Array.isArray(parts)) {
      invalid.add(key)
      return ''
    }
    return parts
      .map((r) => {
        const value = r.plain_text ?? r.text?.content
        if (typeof value !== 'string') {
          invalid.add(key)
          return ''
        }
        return value
      })
      .join('')
  }
  const selected = (key: string) => props[key]?.select?.name ?? ''
  for (const name of Object.keys(enums))
    if (selected(name) && !enums[name].includes(selected(name))) invalid.add(name)
  const row: Row = {
    id,
    source,
    added: props.Added?.created_time ?? p.created_time,
    edited: p.last_edited_time,
    name: text('Name'),
    key: text('Key').normalize('NFC').trim(),
    kind: selected('Type') as Kind,
    front: text('Front'),
    back: text('Back'),
    reading: text('Reading'),
    explanation: text('Explanation'),
    example: text('Example'),
    translation: text('Translation'),
    mistake: text('Error Note'),
    tags: props.Tags?.multi_select?.map((x) => x.name) ?? [],
    level: selected('JLPT') || 'Unclassified',
    lesson: props['Source Date']?.date?.start ?? '',
    status: (selected('Status') || 'Active') as Row['status'],
    missing: !!(p.in_trash || p.archived),
    remote: null,
  }
  for (const [key, value] of Object.entries({
    Name: row.name,
    Key: row.key,
    Type: row.kind,
    Front: row.front,
    Back: row.back,
  }))
    if (!value.trim()) invalid.add(key)
  const s: Schedule = {
    state: text('SRS State'),
    rating: selected('Last Rating') as Rating,
    lastId: text('Last Review ID'),
    count: props['Review Count']?.number ?? 0,
    lapses: props.Lapses?.number ?? 0,
    revision: props['Review Revision']?.number ?? 0,
    due: props['Next Review']?.date?.start ?? '',
    last: props['Last Reviewed']?.date?.start ?? '',
  }
  if (invalid.size) row.issue = 'fields|' + [...invalid].join(', ')
  if (Object.values(s).some(Boolean)) {
    try {
      if (!s.state) throw new Problem('state')
      const card = hydrate(s, id, matchesNotionDate)
      // Preserve the original FSRS times for scheduling and outbox comparisons.
      s.due = card.dueAt.toISOString()
      s.last = card.lastReviewAt!.toISOString()
      if (Date.parse(s.last) > Date.now() + 300000) throw new Problem('clock')
      row.remote = s
    } catch (error) {
      row.issue =
        error instanceof Problem && ['clock', 'version'].includes(error.code) ? error.code : 'state'
      row.rawSchedule = JSON.stringify(s)
    }
  }
  return row
}
