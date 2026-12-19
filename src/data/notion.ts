import { Problem, uuid, type Row, type Schedule, type Connection } from '../domain/model'
import { checkSchema, decode, patch, type Page } from './codec'

export interface Repository {
  source: string
  snapshot(): Promise<Row[]>
  get(page: string): Promise<Row>
  write(page: string, result: Schedule): Promise<Row>
}
interface QueryResult {
  results: Page[]
  has_more: boolean
  next_cursor?: string
  request_status?: { type: string; incomplete_reason?: string | null }
}
const pause = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms))
export class Notion {
  private next = 0
  private tail = Promise.resolve()
  constructor(
    private token: string,
    private transport = fetch.bind(globalThis),
    private sleep = pause,
  ) {}
  private request<T>(path: string, body?: unknown, method = body ? 'POST' : 'GET'): Promise<T> {
    const run = this.tail.then(async () => {
      for (let attempt = 0; ; attempt++) {
        if (this.next > Date.now()) await this.sleep(this.next - Date.now())
        this.next = Date.now() + 510
        let response: Response
        try {
          response = await this.transport('https://api.notion.com/v1/' + path, {
            method,
            redirect: 'error',
            credentials: 'omit',
            referrerPolicy: 'no-referrer',
            cache: 'no-store',
            signal: AbortSignal.timeout(25000),
            headers: {
              Authorization: 'Bearer ' + this.token,
              'Notion-Version': '2026-12-01',
              'Content-Type': 'application/json',
            },
            body: body ? JSON.stringify(body) : undefined,
          })
        } catch {
          throw new Problem('network')
        }
        const data = await response.json().catch(() => null)
        if (response.ok) {
          if (!data) throw new Problem('network')
          return data as T
        }
        if ([429, 529].includes(response.status)) {
          const delay = Number(response.headers.get('Retry-After') ?? data?.additional_data?.retry_after)
          this.next =
            Date.now() +
            (Number.isFinite(delay) ? Math.max(1, delay) : 2 ** attempt) * 1000 +
            Math.ceil(Math.random() * 350)
          if (attempt >= 2 || delay > 60) throw new Problem('rateLimit')
          continue
        }
        if (response.status === 403 && /block_creation|block limit/i.test(JSON.stringify(data)))
          throw new Problem('blocks')
        throw new Problem(
          (
            { 400: 'invalidRequest', 401: 'auth', 403: 'denied', 404: 'notFound' } as Record<
              number,
              string
            >
          )[response.status] ?? 'service',
        )
      }
    })
    this.tail = run.then(
      () => {},
      () => {},
    )
    return run
  }
  async sources(input: string) {
    const data = await this.request<{ data_sources: { id: string; name: string }[] }>(
      'databases/' + uuid(input),
    )
    if (!data.data_sources?.length) throw new Problem('source')
    return data.data_sources.map((s) => ({ id: uuid(s.id), name: s.name }))
  }
  async connect(input: string): Promise<Connection> {
    const source = uuid(input)
    const data = await this.request<{ id: string; properties: Page['properties'] }>(
      'data_sources/' + source,
    )
    if (uuid(data.id) !== source) throw new Problem('source')
    return { source, fields: checkSchema(data.properties) }
  }
  repository({ source, fields }: Connection): Repository {
    if (uuid(source) !== source) throw new Problem('source')
    const read = (p: Page) => decode(p, source, fields)
    // Use canonical names to avoid double-encoding short, already escaped Notion property IDs.
    const filters = new URLSearchParams(Object.keys(fields).map((name) => ['filter_properties', name]))
    return {
      source,
      snapshot: async () => {
        const rows: Row[] = [],
          seen = new Set<string>()
        let cursor: string | undefined
        do {
          const batch: QueryResult = await this.request('data_sources/' + source + '/query?' + filters, {
            page_size: 100,
            result_type: 'page',
            start_cursor: cursor,
          })
          if (
            typeof batch.has_more !== 'boolean' ||
            !Array.isArray(batch.results) ||
            batch.request_status?.incomplete_reason ||
            batch.request_status?.type === 'incomplete'
          )
            throw new Problem('partial')
          rows.push(...batch.results.map(read))
          if (!batch.has_more) break
          cursor = batch.next_cursor
          if (!cursor || seen.has(cursor)) throw new Problem('partial')
          seen.add(cursor)
        } while (cursor)
        return rows
      },
      get: async (id) => read(await this.request<Page>('pages/' + uuid(id))),
      write: async (id, s) =>
        read(await this.request<Page>('pages/' + uuid(id), patch(s, fields), 'PATCH')),
    }
  }
}
