import { useState, useEffect } from 'react'
import {
  ArrowLeftRight,
  ChevronRight,
  Volume2,
  Square,
  ExternalLink,
  PencilLine,
  TriangleAlert,
} from 'lucide-react'
import type { Card, Kind } from '../domain/model'
import { Problem } from '../domain/model'
import { useApp } from '../useGarden'
import { useText } from '../i18n'

export function useVoices() {
  const [voices, set] = useState<SpeechSynthesisVoice[]>([])
  useEffect(() => {
    const speech = window.speechSynthesis
    if (!speech) return
    function update() {
      set(speech.getVoices().filter((v) => /^ja(-|_|$)/i.test(v.lang)))
    }
    update()
    speech.addEventListener('voiceschanged', update)
    return () => speech.removeEventListener('voiceschanged', update)
  }, [])
  return voices
}
export function Listen({ text }: { text: string }) {
  const { t } = useText(),
    { voice, fail } = useApp()
  const [playing, set] = useState(false)
  const voices = useVoices()
  useEffect(() => () => window.speechSynthesis?.cancel(), [text])
  function speak() {
    if (!window.speechSynthesis) {
      fail(new Problem('speech'))
      return
    }
    speechSynthesis.cancel()
    if (playing) {
      set(false)
      return
    }
    const line = new SpeechSynthesisUtterance(text)
    line.lang = 'ja-JP'
    line.voice =
      voices.find((v) => v.voiceURI === voice) ??
      voices.find((v) => v.lang === 'ja-JP') ??
      voices[0] ??
      null
    line.rate = 0.9
    line.onend = () => set(false)
    line.onerror = (e) => {
      set(false)
      if (!['canceled', 'interrupted'].includes(e.error)) fail(new Problem('speech'))
    }
    set(true)
    speechSynthesis.speak(line)
  }
  return (
    <button
      className="audio icon"
      aria-label={playing ? t('停止', 'Stop') : t('朗读', 'Listen')}
      onClick={speak}
    >
      {playing ? <Square /> : <Volume2 />}
    </button>
  )
}
export function KindIcon({ kind }: { kind: Kind }) {
  return (
    <span aria-hidden className={'kind ' + kind}>
      {kind === 'Vocabulary' ? (
        'あ'
      ) : kind === 'Grammar' ? (
        '文'
      ) : kind === 'Mistake' ? (
        <PencilLine />
      ) : (
        <ArrowLeftRight />
      )}
    </span>
  )
}
export function status(c: Card, now: Date) {
  return c.conflict
    ? 'conflict'
    : c.missing
      ? 'missing'
      : c.issue
        ? 'fields'
        : c.status === 'Suspended'
          ? 'Suspended'
          : !c.local
            ? 'new'
            : Date.parse(c.due) <= +now
              ? 'due'
              : 'later'
}
export function CardList({
  items,
  open,
  recent = false,
}: {
  items: Card[]
  open: (c: Card) => void
  recent?: boolean
}) {
  const { now } = useApp(),
    { label, t, date } = useText()
  return (
    <div className="rows">
      {items.map((c) => (
        <button className="row" key={c.id} onClick={() => open(c)}>
          <KindIcon kind={c.kind} />
          <span className="rowTitle" lang="ja">
            {c.name || c.id}
            {!recent && (
              <small>
                {c.reading} {c.level !== 'Unclassified' && c.level} {c.tags.join(' · ')}
              </small>
            )}
          </span>
          <span className="typeText">{label(c.kind)}</span>
          {(c.duplicate || c.issue || c.conflict) && (
            <TriangleAlert
              className="alertIcon"
              aria-label={label(c.issue || (c.duplicate ? 'duplicate' : 'conflict'))}
            />
          )}
          {!recent && (
            <span className="state">
              {status(c, now) === 'later'
                ? date(c.due, { month: 'short', day: 'numeric' })
                : label(status(c, now))}
            </span>
          )}
          <ChevronRight className="chev" />
        </button>
      ))}
      {!items.length && <p className="muted">{t('没有符合条件的卡片', 'No matching cards')}</p>}
    </div>
  )
}
export function Answer({ c, detail = false }: { c: Card; detail?: boolean }) {
  const { t, date, label } = useText(),
    { isDemo } = useApp()
  return (
    <div className="answer">
      <div className="answerHead">
        <div>
          <strong lang="ja">{c.back}</strong>
          {c.reading && (
            <div lang="ja" className="reading">
              {c.reading}
            </div>
          )}
        </div>
        {(c.reading || c.kind === 'Mistake') && <Listen text={c.reading || c.back} />}
      </div>
      {c.explanation && (
        <section>
          <h4>{t('解析', 'Explanation')}</h4>
          <div lang="zh-CN">{c.explanation}</div>
        </section>
      )}
      {c.example && (
        <section>
          <h4>{t('例句', 'Example')}</h4>
          <div className="between">
            <span lang="ja">{c.example}</span>
            <Listen text={c.example} />
          </div>
          <div lang="zh-CN" className="muted">
            {c.translation}
          </div>
        </section>
      )}
      {c.mistake && (
        <section className="mistake">
          <h4>{t('曾经的错误', 'Past mistake')}</h4>
          <div lang="zh-CN">{c.mistake}</div>
        </section>
      )}
      {detail && (
        <>
          <section className="meta">
            {[label(c.kind), label(c.level), ...c.tags, c.lesson].filter(Boolean).join(' · ')}
            <br />
            {c.key}
          </section>
          {c.local && (
            <section>
              {t('下次复习', 'Next review')} · {date(c.due)}
              <br />
              {t('上次评分', 'Last rating')} · {label(c.local.rating)} · {date(c.local.last)}
              <br />
              {t('复习次数', 'Reviews')} · {c.local.count} · {t('遗忘次数', 'Lapses')} · {c.local.lapses}
            </section>
          )}
          {!isDemo && (
            <a
              className="link"
              href={'https://www.notion.so/' + c.id.replaceAll('-', '')}
              target="_blank"
              rel="noreferrer"
            >
              {t('在 Notion 中打开', 'Open in Notion')} <ExternalLink />
            </a>
          )}
        </>
      )}
    </div>
  )
}
