import { useEffect, useRef, useState } from 'react'
import { Search, SlidersHorizontal, X } from 'lucide-react'
import { levels, types, type Card } from '../domain/model'
import { useText } from '../i18n'
import { useApp } from '../useGarden'
import { Answer, CardList, Listen, status } from './common'
export function Detail({ card, close }: { card: Card; close: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null)
  const { label, t } = useText()
  useEffect(() => {
    dialog.current?.showModal()
  }, [])
  return (
    <dialog
      ref={dialog}
      onClose={close}
      aria-label={card.name}
      onClick={(e) => {
        if (e.target === dialog.current) close()
      }}
    >
      <div className="detail">
        <div className="between">
          <small>
            {t('卡片预览', 'Card preview')} · {label(card.kind)}
          </small>
          <button className="icon" aria-label={t('关闭', 'Close')} onClick={close}>
            <X />
          </button>
        </div>
        {[
          card.issue,
          card.duplicate && 'duplicate',
          card.conflict && 'conflict',
          card.missing && 'missing',
        ].map(
          (k) =>
            k && (
              <p className="warning" key={k}>
                {label(k)}
              </p>
            ),
        )}
        <div className="between">
          <h2 lang="ja">{card.front}</h2>
          <Listen text={card.front} />
        </div>
        <Answer c={card} detail />
      </div>
    </dialog>
  )
}
export function Library({ open }: { open: (c: Card) => void }) {
  const { deck, now } = useApp(),
    { label, t } = useText()
  const [query, setQuery] = useState(''),
    [kind, setKind] = useState(''),
    [level, setLevel] = useState(''),
    [tag, setTag] = useState(''),
    [state, setState] = useState(''),
    [sort, setSort] = useState(''),
    [more, setMore] = useState(false)
  const tags = [...new Set(deck.cards.flatMap((c) => c.tags))].sort()
  const result = deck.cards
    .filter(
      (c) =>
        (!kind || kind === c.kind) &&
        (!level || level === c.level) &&
        (!tag || c.tags.includes(tag)) &&
        (!state || status(c, now) === state || (state === 'duplicate' && c.duplicate)) &&
        [
          c.name,
          c.key,
          c.front,
          c.back,
          c.reading,
          c.example,
          c.translation,
          c.explanation,
          c.mistake,
          ...c.tags,
        ]
          .join(' ')
          .normalize('NFKC')
          .toLowerCase()
          .includes(query.trim().normalize('NFKC').toLowerCase()),
    )
    .sort((a, b) => (sort ? (a.due || 'z').localeCompare(b.due || 'z') : b.added.localeCompare(a.added)))
  const select = (
    title: string,
    value: string,
    change: (v: string) => void,
    options: readonly string[],
    raw = false,
  ) => (
    <select aria-label={title} value={value} onChange={(e) => change(e.target.value)}>
      <option value="">{title}</option>
      {options.map((v) => (
        <option key={v} value={v}>
          {raw ? v : label(v)}
        </option>
      ))}
    </select>
  )
  return (
    <div className="narrow">
      <h1>
        {label('Library')}{' '}
        <small>
          {result.length} / {deck.cards.length}
        </small>
      </h1>
      <div className="toolbar">
        <label className="search">
          <Search />
          <input
            aria-label={t('搜索', 'Search')}
            placeholder={t('搜索日语、读音、中文…', 'Search Japanese, readings, Chinese…')}
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
        </label>
        <button className="secondary" aria-expanded={more} onClick={() => setMore(!more)}>
          <SlidersHorizontal />
          {t('筛选', 'Filters')}
          {[kind, level, tag, state, sort].filter(Boolean).length || ''}
        </button>
      </div>
      {more && (
        <div className="filters">
          {select(t('所有类型', 'All types'), kind, setKind, types)}
          {select(t('所有等级', 'All levels'), level, setLevel, levels)}
          {select(t('所有标签', 'All tags'), tag, setTag, tags, true)}
          {select(t('所有状态', 'All states'), state, setState, [
            'due',
            'new',
            'later',
            'Suspended',
            'duplicate',
            'conflict',
            'fields',
            'missing',
          ])}
          <select aria-label={t('排序', 'Sort')} value={sort} onChange={(e) => setSort(e.target.value)}>
            <option value="">{t('最新添加', 'Newest first')}</option>
            <option value="due">{t('最早到期', 'Earliest due')}</option>
          </select>
          <button
            className="link"
            onClick={() => {
              setQuery('')
              setKind('')
              setTag('')
              setLevel('')
              setState('')
              setSort('')
            }}
          >
            {t('清空', 'Reset')}
          </button>
        </div>
      )}
      <section className="panel">
        <CardList items={result} open={open} />
      </section>
    </div>
  )
}
