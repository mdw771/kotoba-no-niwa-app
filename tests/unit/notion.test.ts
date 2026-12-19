import { expect, it, vi } from 'vitest'
import { ratings } from '../../src/domain/model'
import { Notion } from '../../src/data/notion'
import { schema, enums, checkSchema, decode, patch, type Page } from '../../src/data/codec'
import { hydrate, review } from '../../src/domain/scheduler'
const source = crypto.randomUUID(),
  id = crypto.randomUUID()
const props = Object.fromEntries(
  Object.entries(schema).map(([name, type], i) => [
    name,
    {
      type,
      id: 'p' + i,
      [type]: type === 'select' ? { options: enums[name].map((name) => ({ name })) } : null,
    },
  ]),
)
const fields = checkSchema(props as Page['properties'])
function row(): Page {
  const properties = Object.fromEntries(
    Object.entries(schema).map(([key, type]) => [
      key,
      {
        type,
        id: fields[key],
        [type]: ['title', 'rich_text'].includes(type)
          ? ['Name', 'Key', 'Front', 'Back'].includes(key)
            ? [{ plain_text: '日本' }, { plain_text: '中文' }]
            : []
          : key === 'Type'
            ? { name: 'Grammar' }
            : null,
      },
    ]),
  )
  return {
    id,
    properties,
    parent: { data_source_id: source },
    created_time: '',
    last_edited_time: '',
  } as Page
}
it('validates enums and required fields', () => {
  expect(() =>
    checkSchema({ ...props, Type: { id: 'bad', type: 'select' } } as Page['properties']),
  ).toThrow('schema')
  const page = row()
  page.properties.Front.rich_text = []
  expect(decode(page, source, fields).issue).toContain('Front')
  page.properties['Review Count'].number = 1
  expect(decode(page, source, fields).issue).toBe('state')
})
it('round-trips scheduling only, including dates, kana and surrogate pairs', () => {
  const page = row(),
    s = review(id, null, new Date(), 'Good', crypto.randomUUID())
  s.state = JSON.stringify({ ...JSON.parse(s.state), extra: 'あ𠮷'.repeat(1800) })
  const { properties } = patch(s, fields)
  expect(Object.keys(properties)).toEqual(expect.arrayContaining(Object.values(fields).slice(-8)))
  expect(Object.keys(properties)).toHaveLength(8)
  for (const p of Object.values(page.properties)) Object.assign(p, properties[p.id])
  expect(decode(page, source, fields)).toMatchObject({ front: '日本中文', remote: s, status: 'Active' })
})
it.each(ratings)('restores exact %s times from state when Notion truncates to minutes', (rating) => {
  const page = row()
  const s = review(id, null, new Date('2025-01-01T23:59:58.765Z'), rating, crypto.randomUUID())
  const { properties } = patch(s, fields)
  for (const p of Object.values(page.properties)) Object.assign(p, properties[p.id])
  page.properties['Last Reviewed'].date = { start: '2025-01-01T17:59:00.000-06:00' }
  page.properties['Next Review'].date = { start: s.due.slice(0, 16) + ':00.000Z' }
  const decoded = decode(page, source, fields)
  expect(decoded.issue).toBeUndefined()
  expect(decoded.remote).toEqual(s)
  // Local and imported schedules must still agree down to the millisecond.
  expect(() => hydrate({ ...s, last: '2025-01-01T23:59:00.000Z' }, id)).toThrow('state')
})
it('rejects other date changes and inconsistent metadata even within the same minute', () => {
  const page = row()
  const s = review(id, null, new Date('2025-01-01T23:59:58.765Z'), 'Good', crypto.randomUUID())
  const { properties } = patch(s, fields)
  for (const p of Object.values(page.properties)) Object.assign(p, properties[p.id])
  for (const start of ['2025-01-01T23:59:58.764Z', '2025-01-02T00:00:00Z', '2025-01-01', '']) {
    page.properties['Last Reviewed'].date = { start }
    expect(decode(page, source, fields)).toMatchObject({ issue: 'state', remote: null })
  }
  page.properties['Last Reviewed'].date = { start: '2025-01-01T23:59:00Z' }
  page.properties['Next Review'].date = { start: new Date(Date.parse(s.due) + 60000).toISOString() }
  expect(decode(page, source, fields).issue).toBe('state')
  page.properties['Next Review'].date = { start: s.due }
  page.properties['Review Count'].number = 2
  expect(decode(page, source, fields).issue).toBe('state')
})
it('follows cursors and explicitly requests page fields', async () => {
  const send = vi.fn(async (url: RequestInfo | URL, options?: RequestInit) => {
    expect(String(url)).toContain(
      'https://api.notion.com/v1/data_sources/' + source + '/query?filter_properties=Name',
    )
    expect(options?.redirect).toBe('error')
    const cursor = JSON.parse(options?.body as string).start_cursor
    return Response.json({ results: [row()], has_more: !cursor, next_cursor: 'next' })
  })
  const result = await new Notion('', send, async () => {}).repository({ source, fields }).snapshot()
  expect(result).toHaveLength(2)
})
it.each([
  [401, 'auth'],
  [403, 'denied'],
  [404, 'notFound'],
  [500, 'service'],
  [403, 'blocks'],
] as const)('maps %i to %s without exposing response', async (status, error) => {
  const api = new Notion('', async () =>
    Response.json({ message: error === 'blocks' ? 'block_creation' : 'private' }, { status }),
  )
  await expect(api.connect(source)).rejects.toThrow(error)
})
it('bounds retries and honors Retry-After', async () => {
  const sleep = vi.fn(async () => {})
  const api = new Notion(
    '',
    async () => Response.json({}, { status: 429, headers: { 'Retry-After': '4' } }),
    sleep,
  )
  await expect(api.connect(source)).rejects.toThrow('rateLimit')
  expect(sleep).toHaveBeenCalledTimes(2)
  expect(sleep).toHaveBeenCalledWith(expect.toSatisfy((ms: number) => ms >= 3990))
})
