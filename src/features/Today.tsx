import {
  ArrowRight,
  CalendarDays,
  ChevronRight,
  CloudOff,
  Leaf,
  RefreshCw,
  Sprout,
  BookOpen,
} from 'lucide-react'
import { useApp } from '../useGarden'
import { useText } from '../i18n'
import { sameDay, type Card } from '../domain/model'
import { CardList } from './common'

export function Week() {
  const { deck, now, study } = useApp(),
    { t, date } = useText()
  const days = Array.from({ length: 7 }, (_, i) => {
    const day = new Date(now)
    day.setDate(now.getDate() - ((now.getDay() + 6) % 7) + i)
    return { day, count: deck.history.filter((e) => sameDay(day, new Date(e.time))).length }
  })
  const total = days.reduce((n, d) => n + d.count, 0)
  return (
    <section className="panel week">
      <h2>
        <CalendarDays />
        {t('本周学习', 'This week')}
      </h2>
      <div className="weekdays">
        {days.map(({ day, count }, i) => (
          <div
            key={i}
            className={sameDay(day, now) ? 'current' : ''}
            title={date(day, { day: 'numeric', month: 'short' }) + ' · ' + count}
          >
            <span>{t('一二三四五六日'[i], ['M', 'T', 'W', 'T', 'F', 'S', 'S'][i])}</span>
            <span className={count ? 'studied' : ''}>
              {count ? <Leaf aria-label={String(count)} /> : day.getDate()}
            </span>
          </div>
        ))}
      </div>
      <div className="progressNote">
        {t('今日已复习', 'Reviewed today')}
        <b>
          {study.today.length} {t('次', '')}
        </b>
        <span>·</span>
        {t('本周累计', 'This week')}
        <b>
          {total} {t('次', '')}
        </b>
      </div>
    </section>
  )
}
export function Today({ open }: { open: (c: Card) => void }) {
  const { deck, now, study, isDemo, connected, busy, online, go, synchronize, paused, nextDue } =
    useApp()
  const { label, t, date } = useText()
  const issues = deck.cards.filter((c) => c.issue || c.duplicate || c.conflict).length
  const recent = deck.cards
    .filter((c) => !c.missing)
    .sort((a, b) => b.added.localeCompare(a.added))
    .slice(0, 5)
  return (
    <>
      <section className="hero">
        <div className="art" />
        <div className="heroBody">
          <div className="date">{date(now, { month: 'long', day: 'numeric', weekday: 'long' })}</div>
          <h1>{t('今日复习', 'Today’s review')}</h1>
          <div className="counts">
            <div>
              <b>{study.due.length}</b>
              {t('到期', 'Due')}
            </div>
            <i />
            <div>
              <b>{study.fresh.length}</b>
              {t('新卡', 'New')}
            </div>
            <i />
            <div>
              <b>{study.today.length}</b>
              {t('已复习', 'Reviewed')}
            </div>
          </div>
          {study.items.length ? (
            <button className="primary" onClick={() => go('Review')}>
              {label(paused ? 'continue' : 'start')}
              <ArrowRight />
            </button>
          ) : (
            <div className="caught">
              <Sprout />
              {label('empty')}
              {nextDue && <small>{date(nextDue)}</small>}
            </div>
          )}
        </div>
      </section>
      {!!issues && (
        <button
          className="warning"
          onClick={() => go(deck.cards.some((c) => c.conflict) ? 'Settings' : 'Library')}
        >
          {t('有卡片需要检查', 'Cards need attention')} · {issues}
          <ChevronRight />
        </button>
      )}
      <div className="columns">
        <section className="panel recent">
          <div className="between">
            <h2>
              <BookOpen />
              {t('最近添加', 'Recently added')}
            </h2>
            <button className="link" onClick={() => go('Library')}>
              {t('查看全部', 'View all')}
              <ChevronRight />
            </button>
          </div>
          <CardList items={recent} open={open} recent />
        </section>
        <aside>
          <Week />
          <section className="panel notionBox">
            <div className="between">
              <h2>
                <span className="notionIcon">N</span>
                {isDemo ? label('connect') : t('Notion 同步', 'Notion sync')}
              </h2>
              {!online && <CloudOff />}
            </div>
            <p>
              {isDemo ? (
                t(
                  '当前为本地演示。连接后，即可同步你的日语卡片和复习进度。',
                  'You’re using sample cards. Connect to sync your Japanese cards and review progress.',
                )
              ) : (
                <>
                  {t('上次同步', 'Last sync')} ·{' '}
                  {deck.connection.synced ? date(deck.connection.synced) : '—'}
                  <br />
                  {deck.pending.length} {label('pending')} ·{' '}
                  {deck.cards.filter((c) => c.conflict).length} {label('conflict')}
                </>
              )}
            </p>
            {connected ? (
              <button className="link" disabled={busy || !online} onClick={() => void synchronize()}>
                <RefreshCw />
                {label(busy ? 'busy' : 'sync')}
              </button>
            ) : (
              <button className="link" onClick={() => go('Settings')}>
                {t('前往设置', 'Open settings')}
                <ArrowRight />
              </button>
            )}
          </section>
        </aside>
      </div>
    </>
  )
}
