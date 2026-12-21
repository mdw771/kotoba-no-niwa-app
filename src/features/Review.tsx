import { useState, useEffect } from 'react'
import { ArrowLeft, Eye, Sprout, Check } from 'lucide-react'
import { type Card, ratings } from '../domain/model'
import { intervals } from '../domain/scheduler'
import { useText } from '../i18n'
import { useApp } from '../useGarden'
import { Answer, KindIcon, Listen } from './common'
function StudyCard({ card }: { card: Card }) {
  const { save, saving, fail } = useApp(),
    { t, label } = useText()
  const [preview, set] = useState<number[]>()
  function reveal() {
    if (preview) return
    try {
      set(intervals(card.id, card.local, new Date()))
    } catch (e) {
      fail(e)
    }
  }
  function duration(ms: number) {
    if (ms < 3600000) return Math.max(1, Math.round(ms / 60000)) + t(' 分钟', ' min')
    if (ms < 86400000) return Math.round(ms / 3600000) + t(' 小时', ' h')
    return Math.round(ms / 86400000) + t(' 天', ' d')
  }
  useEffect(() => {
    function key(e: KeyboardEvent) {
      if (e.altKey || e.ctrlKey || e.metaKey || e.repeat || saving) return
      if (e.code === 'Space' && !preview && !(e.target instanceof HTMLButtonElement)) {
        e.preventDefault()
        reveal()
      }
      if (preview && /^[1-4]$/.test(e.key)) void save(card, ratings[Number(e.key) - 1])
    }
    window.addEventListener('keydown', key)
    return () => window.removeEventListener('keydown', key)
  })
  return (
    <>
      <section className="panel studyCard">
        <div className="between">
          <span className="kindLabel">
            <KindIcon kind={card.kind} />
            {label(card.kind)}
          </span>
          <Listen text={card.front.split('\n')[0]} />
        </div>
        <div className={'prompt' + (preview ? ' flipped' : '')} lang="ja">
          {card.front}
        </div>
        {preview ? (
          <Answer c={card} />
        ) : (
          <button autoFocus className="primary reveal" onClick={reveal}>
            <Eye />
            {t('显示答案', 'Show answer')}
          </button>
        )}
      </section>
      {preview && (
        <>
          <div className="ratings">
            {ratings.map((r, i) => (
              <button key={r} disabled={saving} className={r} onClick={() => void save(card, r)}>
                <b>{label(r)}</b>
                <span>{duration(preview[i])}</span>
              </button>
            ))}
          </div>
          <p className="hint">
            {t(
              '答错请选「忘记」，答对但费力请选「困难」。',
              'Choose Again for a wrong answer. Choose Hard for a difficult but correct answer.',
            )}
          </p>
        </>
      )}
    </>
  )
}
export function Review() {
  const { go, session, study, deck, cap, nextDue } = useApp(),
    { label, t, date } = useText()
  const count = session.length
  // A due timer can reorder the queue while the user is reading either side.
  // Keep the current card until a rating or sync removes it from the queue.
  const [currentId, setCurrentId] = useState<string | undefined>(study.items[0]?.id)
  const card =
    cap && count >= cap
      ? undefined
      : (study.items.find((item) => item.id === currentId) ?? study.items[0])
  if (card?.id !== currentId) setCurrentId(card?.id)
  const total = cap ? Math.min(count + study.items.length, cap) : count + study.items.length
  return (
    <div className="review">
      <div className="between">
        <button className="link" onClick={() => go('Today')}>
          <ArrowLeft />
          {card ? t('暂停复习', 'Pause') : label('Today')}
        </button>
        {!!count && (
          <small>
            <Check />{' '}
            {deck.pending.length ? deck.pending.length + ' ' + label('pending') : label('saved')}
          </small>
        )}
        <b>
          {count} / {total}
        </b>
      </div>
      <progress value={count} max={total || 1} aria-label={t('复习进度', 'Review progress')} />
      {card ? (
        <StudyCard key={card.id + card.local?.lastId + card.front + card.back} card={card} />
      ) : (
        <section className="panel summary">
          <Sprout size={48} />
          <h1>{count ? t('本轮完成', 'Session complete') : label('empty')}</h1>
          {!!count && (
            <div className="ratings">
              {ratings.map((r) => (
                <div key={r}>
                  <b>{session.filter((x) => x === r).length}</b>
                  <small>{label(r)}</small>
                </div>
              ))}
            </div>
          )}
          {nextDue && (
            <p>
              {t('下次复习', 'Next review')} · {date(nextDue)}
            </p>
          )}
          <button className="primary" onClick={() => go('Today')}>
            {t('返回今日', 'Back to Today')}
          </button>
        </section>
      )}
    </div>
  )
}
