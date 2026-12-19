import { useState, useEffect, type FormEvent } from 'react'
import { Cloud, Download, Share2, SlidersHorizontal, Smartphone, TriangleAlert } from 'lucide-react'
import { preview, recover } from '../data/recovery'
import { archive, database } from '../data/store'
import { Notion } from '../data/notion'
import { demo, Problem, problem, type Schedule } from '../domain/model'
import { useText } from '../i18n'
import { useApp } from '../useGarden'
import { useVoices } from './common'

function ConnectionForm() {
  const { t, label } = useText()
  const { connect, busy, source, isDemo, fail, clear, online } = useApp()
  const [mode, setMode] = useState(isDemo ? 'database' : 'source')
  const [id, setId] = useState(isDemo ? '' : source)
  const [token, setToken] = useState('')
  const [remember, setRemember] = useState(false)
  const [loading, setLoading] = useState(false)
  const [choices, setChoices] = useState<{ id: string; name: string }[]>([])
  const [selection, setSelection] = useState('')
  async function submit(e: FormEvent) {
    e.preventDefault()
    clear()
    setLoading(true)
    try {
      const api = new Notion(token.trim())
      let target = id
      if (mode === 'database') {
        if (choices.length) target = selection
        else {
          const sources = await api.sources(id)
          if (sources.length > 1) {
            setChoices(sources)
            return
          }
          target = sources[0].id
        }
      }
      await connect(api, target, remember ? token.trim() : undefined)
    } catch (e) {
      fail(e)
    } finally {
      setLoading(false)
    }
  }
  return (
    <form onSubmit={submit} autoComplete="off">
      <p>
        {t(
          '仅向专用 Cards 页面授予读取和更新权限。令牌只发送给 Notion，默认关闭应用后需重新输入。',
          'Grant read and update access only to your Cards page. The token goes only to Notion and stays in memory by default.',
        )}
      </p>
      <label>
        {t('内部集成令牌', 'Internal integration token')}
        <input
          required
          type="password"
          autoComplete="new-password"
          value={token}
          onChange={(e) => {
            setToken(e.target.value)
            setChoices([])
            setSelection('')
          }}
        />
      </label>
      <div className="pair">
        <select
          aria-label={t('ID 类型', 'ID type')}
          value={mode}
          onChange={(e) => {
            setMode(e.target.value)
            setChoices([])
            setSelection('')
          }}
        >
          <option value="database">{t('数据库 ID', 'Database ID')}</option>
          <option value="source">{t('数据源 ID', 'Data source ID')}</option>
        </select>
        <input
          aria-label="UUID"
          required
          placeholder="UUID"
          autoCapitalize="none"
          spellCheck={false}
          value={id}
          onChange={(e) => {
            setId(e.target.value)
            setChoices([])
            setSelection('')
          }}
        />
      </div>
      {!!choices.length && (
        <label>
          {t('请选择 Cards 数据源', 'Select the Cards data source')}
          <select required value={selection} onChange={(e) => setSelection(e.target.value)}>
            <option value="">—</option>
            {choices.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name} · {c.id}
              </option>
            ))}
          </select>
        </label>
      )}
      <label className="check">
        <input type="checkbox" checked={remember} onChange={(e) => setRemember(e.target.checked)} />
        {t('在此设备记住令牌', 'Remember token on this device')}
      </label>
      <small>
        {t(
          '勾选后令牌保存在浏览器数据库中，同源脚本可读取，不受系统钥匙串保护。',
          'Stored in browser storage when enabled. Same-origin scripts can read it. No Keychain protection.',
        )}
      </small>
      <button className="primary" disabled={busy || loading || !online || !token.trim() || !id.trim()}>
        {busy || loading ? label('busy') : t('验证并同步', 'Validate and sync')}
      </button>
    </form>
  )
}
function Recovery() {
  const { t } = useText(),
    { source, connected, isDemo, fail, clear, busy } = useApp()
  const [plan, setPlan] = useState<{ events: number; pages: number; raw: string }>()
  const [working, setWorking] = useState(false)
  if (isDemo) return null
  async function select(file?: File) {
    clear()
    setPlan(undefined)
    if (!file) return
    try {
      if (file.size > 50000000) throw new Problem('file')
      const raw = await file.text()
      setPlan({ ...(await preview(source, raw)), raw })
    } catch (e) {
      fail(problem(e, 'file'))
    }
  }
  async function restore() {
    if (!plan || connected || busy) return
    setWorking(true)
    try {
      await recover(source, plan.raw)
      location.reload()
    } catch (e) {
      fail(problem(e, 'file'))
      setWorking(false)
    }
  }
  return (
    <details>
      <summary>{t('恢复待同步记录', 'Recover pending reviews')}</summary>
      <p>
        {t(
          '请先同步同一数据源，关闭其他标签页，再点「忘记连接」。恢复只追加匹配的复习记录。再次主动连接后才会上传。',
          'Sync this source, close other tabs, then forget the connection. Only matching pending reviews are restored. Reconnect explicitly to upload.',
        )}
      </p>
      {!connected && (
        <label>
          {t('选择导出文件', 'Choose exported file')}
          <input
            type="file"
            accept=".json,application/json"
            onChange={(e) => void select(e.target.files?.[0])}
          />
        </label>
      )}
      {!connected && plan && (
        <>
          <p>
            {t('卡片', 'Cards')} · {plan.pages} · {t('复习次数', 'Reviews')} · {plan.events}
          </p>
          <button disabled={busy || working} className="secondary" onClick={() => void restore()}>
            {t('确认恢复到本机', 'Confirm local recovery')}
          </button>
        </>
      )}
    </details>
  )
}
function Cached() {
  const { t } = useText(),
    { source, switchTo, fail, busy } = useApp()
  const [others, set] = useState<string[]>([])
  useEffect(() => {
    void database
      .then((db) => db.getAllKeys('connections'))
      .then((keys) => set(keys.filter((k) => k !== source && k !== demo)))
      .catch(fail)
  }, [source, fail])
  if (!others.length) return null
  return (
    <details>
      <summary>{t('打开其他本地卡片库', 'Open another cached deck')}</summary>
      <p>{t('若已记住令牌，切换后将同步。', 'Switching syncs the deck if its token is saved.')}</p>
      {others.map((s) => (
        <button key={s} disabled={busy} className="link" onClick={() => switchTo(s)}>
          {s}
        </button>
      ))}
    </details>
  )
}
function Export() {
  const { t, label } = useText(),
    { fail } = useApp()
  async function download(share = false) {
    try {
      const data = await archive()
      const file = new File([data], 'kotoba-' + new Date().toISOString().slice(0, 10) + '.json', {
        type: 'application/json',
      })
      if (share && navigator.canShare?.({ files: [file] })) {
        try {
          await navigator.share({ files: [file] })
          return
        } catch (e) {
          if (e instanceof Error && e.name === 'AbortError') return
        }
      }
      const url = URL.createObjectURL(file),
        a = document.createElement('a')
      a.href = url
      a.download = file.name
      document.body.append(a)
      a.click()
      a.remove()
      setTimeout(() => URL.revokeObjectURL(url), 60000)
    } catch {
      fail(new Problem('exportFail'))
    }
  }
  return (
    <section className="panel">
      <h2>
        <Download />
        {label('export')}
      </h2>
      <p>
        {t(
          '下载所有本地卡片、复习历史和待同步记录，不含令牌。导出文件包含私人内容，请妥善保管。',
          'Download all local decks, history and pending reviews without tokens. Keep this private file safe.',
        )}
      </p>
      <div className="actions">
        <button className="secondary" onClick={() => void download()}>
          <Download />
          {t('下载 JSON', 'Download JSON')}
        </button>
        {typeof navigator.canShare === 'function' && (
          <button className="link" onClick={() => void download(true)}>
            <Share2 />
            {t('分享文件', 'Share file')}
          </button>
        )}
      </div>
      <Recovery />
    </section>
  )
}
function Conflicts() {
  const { t, label, date } = useText(),
    { deck, resolve, busy } = useApp()
  const summary = (s: Schedule | null) =>
    s
      ? t('版本 ', 'Revision ') +
        s.revision +
        ' · ' +
        label(s.rating) +
        ' · ' +
        date(s.last) +
        ' → ' +
        date(s.due)
      : label('new')
  return deck.cards
    .filter((c) => c.conflict)
    .map((c) => (
      <section key={c.id} className="panel">
        <h2>
          <TriangleAlert />
          {label('conflict')} · {c.name}
        </h2>
        <p>
          {t('本地', 'Local')} · {summary(c.local)}
          <br />
          Notion · {c.missing ? label('missing') : c.issue ? label(c.issue) : summary(c.remote)}
        </p>
        <p>
          {t(
            '此卡已停止写入。请先导出记录，或确认放弃此卡的本地修改。',
            'Writes paused for this card. Export your records or explicitly discard local changes.',
          )}
        </p>
        <button
          className="secondary danger"
          disabled={busy}
          onClick={() => {
            if (
              confirm(
                t(
                  '永久丢弃此卡的待同步复习，保留服务器状态？',
                  'Discard pending reviews for this card and keep the server state?',
                ),
              )
            )
              void resolve(c)
          }}
        >
          {t('放弃本地修改', 'Discard local changes')}
        </button>
      </section>
    ))
}
export function Settings() {
  const { t, label, date } = useText()
  const {
    busy,
    source,
    isDemo,
    switchTo,
    connected,
    remembered,
    synchronize,
    reset,
    forget,
    fail,
    limit,
    setLimit,
    cap,
    setCap,
    lang,
    setLang,
    voice,
    setVoice,
    deck,
    online,
  } = useApp()
  const voices = useVoices()
  return (
    <div className="settings narrow">
      <h1>{label('Settings')}</h1>
      <Conflicts />
      <section className="panel">
        <h2>
          <Cloud />
          {connected ? t('已连接 Notion', 'Notion connected') : label('connect')}
        </h2>
        {!isDemo && (
          <>
            <p>
              {t('数据源', 'Data source')} · {source}
              <br />
              {t('上次同步', 'Last sync')} ·{' '}
              {deck.connection.synced ? date(deck.connection.synced) : '—'} · {deck.pending.length}{' '}
              {label('pending')}
            </p>
            {connected && (
              <p>
                {remembered
                  ? t('此设备已记住令牌', 'Token saved on this device')
                  : t('令牌仅保存在内存中', 'Token in memory only')}
              </p>
            )}
            <div className="actions">
              {connected && (
                <>
                  <button
                    className="primary"
                    disabled={busy || !online}
                    onClick={() => void synchronize()}
                  >
                    {label(busy ? 'busy' : 'sync')}
                  </button>
                  <button className="link" disabled={busy} onClick={() => void forget().catch(fail)}>
                    {t('忘记连接，保留卡片', 'Forget connection, keep cards')}
                  </button>
                </>
              )}
              <button
                className="link"
                disabled={busy}
                onClick={() => {
                  switchTo(demo)
                }}
              >
                {t('进入演示模式', 'Use demo mode')}
              </button>
            </div>
          </>
        )}
        {connected ? (
          <details>
            <summary>{t('更换数据源或令牌', 'Change source or token')}</summary>
            <ConnectionForm />
          </details>
        ) : (
          <ConnectionForm />
        )}
        <Cached />
      </section>
      <section className="panel">
        <h2>
          <SlidersHorizontal />
          {t('学习偏好', 'Preferences')}
        </h2>
        <label>
          {t('界面语言', 'Interface language')}
          <select value={lang} onChange={(e) => setLang(e.target.value === 'zh' ? 'zh' : 'en')}>
            <option value="zh">简体中文</option>
            <option value="en">English</option>
          </select>
        </label>
        <label>
          {t('每日新卡上限', 'Daily new cards')}
          <input
            type="number"
            min={0}
            max={999}
            value={limit}
            onFocus={(e) => e.target.select()}
            onChange={(e) => setLimit(Math.min(999, Math.max(0, Math.floor(+e.target.value))))}
          />
        </label>
        <label>
          {t('每轮复习上限（0 表示不限）', 'Session limit (0 for unlimited)')}
          <input
            type="number"
            min={0}
            max={999}
            value={cap}
            onFocus={(e) => e.target.select()}
            onChange={(e) => setCap(Math.min(999, Math.max(0, Math.floor(+e.target.value))))}
          />
        </label>
        <label>
          {t('日语语音', 'Japanese voice')}
          <select value={voice} onChange={(e) => setVoice(e.target.value)}>
            <option value="">{t('系统默认', 'System default')}</option>
            {voices.map((v) => (
              <option key={v.voiceURI} value={v.voiceURI}>
                {v.name}
              </option>
            ))}
          </select>
        </label>
        <small>
          FSRS-7 ·{' '}
          {t(
            '目标记忆保持率固定为 90%。语音可能需要联网。',
            'Target retention fixed at 90%. Voices may require internet.',
          )}
        </small>
      </section>
      <Export />
      <section className="panel">
        <h2>
          <Smartphone />
          {t('安装与离线复习', 'Installation and offline review')}
        </h2>
        <p>
          {t(
            '在 iPhone 的 Safari 中轻点「分享」→「添加到主屏幕」。首次安装后请联网打开并同步。',
            'In Safari on iPhone, tap Share → Add to Home Screen. Open online and sync after installation.',
          )}
        </p>
        <p>
          {t(
            '重新联网或回到前台时同步。请只在一台设备上复习。浏览器清理存储会丢失尚未同步的记录。',
            'Sync runs on reconnect or foreground. Review on one device at a time. Browser storage eviction can erase unsynced work.',
          )}
        </p>
        {isDemo && (
          <button
            className="link danger"
            onClick={() => {
              if (
                confirm(
                  t('清除演示复习历史并重置示例卡片？', 'Clear demo history and reset sample cards?'),
                )
              )
                void reset()
            }}
          >
            {t('重置演示数据', 'Reset demo data')}
          </button>
        )}
      </section>
    </div>
  )
}
