import { createContext, useContext, useState, useRef, useEffect, useCallback } from 'react'
import {
  demo,
  emptyDeck,
  problem,
  Problem,
  queue,
  type Card,
  type Lang,
  type Rating,
  type Connection,
} from './domain/model'
import { database, load, seed, rate, remember, discard } from './data/store'
import { Notion } from './data/notion'
import { sync, exclusive } from './sync/sync'

export const tabs = ['Today', 'Library', 'Review', 'Settings'] as const
export type Tab = (typeof tabs)[number]
function usePreference<T extends string | number>(key: string, fallback: T) {
  const [value, set] = useState<T>(
    () => JSON.parse(localStorage.getItem('niwa.' + key) ?? 'null') ?? fallback,
  )
  return [
    value,
    (next: T) => {
      localStorage.setItem('niwa.' + key, JSON.stringify(next))
      set(next)
    },
  ] as const
}
export function useGarden() {
  const [lang, setLang] = usePreference<Lang>('lang', 'zh')
  const [source, setSource] = usePreference<string>('source', demo)
  const [limit, setLimit] = usePreference<number>('limit', 10)
  const [cap, setCap] = usePreference<number>('cap', 0)
  const [voice, setVoice] = usePreference<string>('voice', '')
  const [deck, setDeck] = useState(emptyDeck(source))
  const [tab, setTab] = useState<Tab>('Today')
  const [ready, setReady] = useState(false)
  const [online, setOnline] = useState(navigator.onLine)
  const [syncFailed, setSyncFailed] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<Problem>()
  const [connected, setConnected] = useState(false)
  const [remembered, setRemembered] = useState(false)
  const [now, setNow] = useState(() => new Date())
  const [session, setSession] = useState<Rating[]>([])
  const [paused, setPaused] = useState(false)
  const [saving, setSaving] = useState(false)
  const savingRef = useRef(false)
  const active = useRef(source)
  const client = useRef<{ source: string; api: Notion; connection: Connection } | null>(null)
  const running = useRef(false)
  const timer = useRef<number | undefined>(undefined)
  const pendingRefresh = useRef(false)
  const channel = useRef<BroadcastChannel | null>(null)
  const isDemo = source === demo
  const refresh = useCallback(async (id: string, notify = false) => {
    const data = await load(id)
    if (active.current === id) {
      setDeck(data)
      setNow(new Date())
      setReady(true)
    }
    if (notify) channel.current?.postMessage(id)
  }, [])
  const fail = useCallback((e: unknown) => setError(problem(e)), [])
  const synchronize = useCallback(
    async function run(full = true) {
      const remote = client.current
      if (!remote || !navigator.onLine || active.current !== remote.source) return
      if (running.current) {
        pendingRefresh.current = true
        return
      }
      running.current = true
      setBusy(true)
      setError(undefined)
      try {
        if (full || !remote.connection.fields.Name)
          remote.connection = await remote.api.connect(remote.source)
        await sync(remote.api.repository(remote.connection), remote.connection, full)
        setSyncFailed(false)
      } catch (e) {
        setSyncFailed(true)
        fail(e)
      } finally {
        await refresh(remote.source, true).catch(fail)
        running.current = false
        setBusy(false)
        if (pendingRefresh.current) {
          pendingRefresh.current = false
          void run(true)
        }
      }
    },
    [refresh, fail],
  )
  useEffect(() => {
    let alive = true
    async function launch() {
      if (isDemo) await seed()
      if (!alive) return
      await refresh(source)
      if (isDemo) return
      const token = await (await database).get('secrets', source)
      if (!alive) return
      setRemembered(!!token)
      if (token && !client.current) {
        client.current = { source, api: new Notion(token), connection: emptyDeck(source).connection }
        setConnected(true)
        void synchronize()
      }
    }
    void launch().catch(fail)
    const tick = () => setNow(new Date())
    function wake() {
      tick()
      setOnline(navigator.onLine)
      if (document.visibilityState === 'visible' && navigator.onLine) {
        clearTimeout(timer.current)
        timer.current = window.setTimeout(() => void synchronize(), 450)
      }
    }
    if ('BroadcastChannel' in window) {
      channel.current = new BroadcastChannel('niwa')
      channel.current.onmessage = (e) => {
        if (e.data === source) void refresh(source).catch(fail)
        if (e.data?.forgot === source) {
          client.current = null
          setConnected(false)
          setRemembered(false)
        }
      }
    }
    const interval = window.setInterval(tick, 15000)
    window.addEventListener('online', wake)
    window.addEventListener('offline', wake)
    document.addEventListener('visibilitychange', wake)
    return () => {
      alive = false
      channel.current?.close()
      clearTimeout(timer.current)
      clearInterval(interval)
      window.removeEventListener('online', wake)
      window.removeEventListener('offline', wake)
      document.removeEventListener('visibilitychange', wake)
    }
  }, [source, isDemo, refresh, fail, synchronize])
  useEffect(() => {
    const warn = (event: BeforeUnloadEvent) => {
      if (savingRef.current) {
        event.preventDefault()
        event.returnValue = true
      }
    }
    window.addEventListener('beforeunload', warn)
    return () => window.removeEventListener('beforeunload', warn)
  }, [])
  const study = queue(deck, now, limit)
  const nextDue = deck.cards
    .filter(
      (c) => !c.issue && !c.conflict && !c.missing && c.status === 'Active' && Date.parse(c.due) > +now,
    )
    .map((c) => c.due)
    .sort()[0]
  useEffect(() => {
    if (nextDue) {
      const timeout = setTimeout(
        () => setNow(new Date()),
        Math.min(2147483647, Math.max(100, Date.parse(nextDue) - Date.now() + 5)),
      )
      return () => clearTimeout(timeout)
    }
  }, [nextDue])
  function go(page: Tab) {
    if (savingRef.current) return
    if (tab === 'Review' && page !== 'Review')
      setPaused(session.length > 0 && !!study.items.length && (!cap || session.length < cap))
    if (page === 'Review' && tab !== 'Review') {
      if (!paused) setSession([])
      setPaused(false)
      setNow(new Date())
    }
    window.speechSynthesis?.cancel()
    setTab(page)
    window.scrollTo(0, 0)
  }
  function switchTo(id: string) {
    active.current = id
    clearTimeout(timer.current)
    client.current = null
    setConnected(false)
    setRemembered(false)
    setReady(false)
    setSession([])
    setPaused(false)
    setError(undefined)
    setSource(id)
    setDeck(emptyDeck(id))
  }
  async function connect(api: Notion, id: string, token?: string) {
    if (running.current) return
    running.current = true
    setBusy(true)
    setError(undefined)
    try {
      const connection = await api.connect(id)
      await sync(api.repository(connection), connection)
      await remember(connection.source, token)
      if (source !== connection.source) switchTo(connection.source)
      client.current = { source: connection.source, api, connection }
      setSyncFailed(false)
      setConnected(true)
      setRemembered(!!token)
      await refresh(connection.source, true)
      go('Today')
    } catch (e) {
      fail(e)
    } finally {
      running.current = false
      setBusy(false)
    }
  }
  async function forget() {
    if (running.current) return
    await remember(source)
    channel.current?.postMessage({ forgot: source })
    client.current = null
    setConnected(false)
    setRemembered(false)
    setError(undefined)
  }
  async function save(card: Card, rating: Rating) {
    if (savingRef.current) return
    savingRef.current = true
    setSaving(true)
    setError(undefined)
    try {
      await rate(card, rating)
      setSession((prev) => [...prev, rating])
      await refresh(source, true)
      clearTimeout(timer.current)
      timer.current = window.setTimeout(() => void synchronize(false), 300)
    } catch (e) {
      fail(e)
      await refresh(source).catch(fail)
    } finally {
      savingRef.current = false
      setSaving(false)
    }
  }
  async function resolve(c: Card) {
    try {
      await exclusive(source, () => discard(c))
      await refresh(source, true)
    } catch (e) {
      fail(e)
    }
  }
  async function reset() {
    try {
      await seed(true)
      setSession([])
      setPaused(false)
      await refresh(demo, true)
    } catch (e) {
      fail(e)
    }
  }
  return {
    syncFailed,
    deck,
    study,
    now,
    nextDue,
    go,
    tab,
    ready,
    source,
    isDemo,
    online,
    busy,
    connected,
    remembered,
    synchronize,
    connect,
    forget,
    switchTo,
    error,
    fail,
    clear: () => setError(undefined),
    session,
    paused,
    save,
    saving,
    resolve,
    reset,
    lang,
    setLang,
    limit,
    setLimit,
    cap,
    setCap,
    voice,
    setVoice,
  }
}
export const Garden = createContext<ReturnType<typeof useGarden>>(null!)
export const useApp = () => useContext(Garden)
