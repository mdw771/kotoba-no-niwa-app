import { createRoot } from 'react-dom/client'
import { useEffect, useState } from 'react'
import {
  Sun,
  LibraryBig,
  Layers,
  Settings2,
  X,
  Globe2,
  CloudOff,
  CloudCheck,
  Cloud,
  FlaskConical,
  RefreshCw,
} from 'lucide-react'
import { useRegisterSW } from 'virtual:pwa-register/react'
import { Garden, tabs, useApp, useGarden } from './useGarden'
import { Language, useText } from './i18n'
import { Today } from './features/Today'
import { Library, Detail } from './features/Library'
import { Review } from './features/Review'
import { Settings } from './features/Settings'
import type { Card } from './domain/model'
import './style.css'
function App() {
  const {
    syncFailed,
    lang,
    setLang,
    tab,
    go,
    ready,
    deck,
    busy,
    isDemo,
    error,
    clear,
    online,
    connected,
    saving,
  } = useApp()
  const { t, label } = useText()
  const [detail, setDetail] = useState<string>()
  const card = detail ? deck.cards.find((c) => c.id === detail) : undefined
  const open = (c: Card) => setDetail(c.id)
  const {
    needRefresh: [update],
    updateServiceWorker,
  } = useRegisterSW()
  const Status = !online
    ? CloudOff
    : isDemo
      ? FlaskConical
      : busy
        ? RefreshCw
        : connected && !syncFailed && !deck.pending.length
          ? CloudCheck
          : Cloud
  const status = isDemo
    ? label('demo')
    : !online
      ? label('offline')
      : busy
        ? label('busy')
        : deck.pending.length
          ? deck.pending.length + ' ' + label('pending')
          : connected
            ? syncFailed
              ? t('同步失败', 'Sync failed')
              : t('已同步', 'Synced')
            : t('未连接', 'Disconnected')
  useEffect(() => {
    document.documentElement.lang = lang === 'zh' ? 'zh-CN' : 'en'
  }, [lang])
  return (
    <>
      <header>
        <div className="shell bar">
          <button className="brand" lang="ja" onClick={() => go('Today')}>
            <img src={import.meta.env.BASE_URL + 'sprout.svg'} alt="" />
            ことばの庭
          </button>
          <nav>
            {tabs.map((page, i) => {
              const Icon = [Sun, LibraryBig, Layers, Settings2][i]
              return (
                <button
                  key={page}
                  aria-current={tab === page ? 'page' : undefined}
                  onClick={() => go(page)}
                >
                  <Icon />
                  {label(page)}
                </button>
              )
            })}
          </nav>
          <div className="tools">
            <button className="mode" onClick={() => go('Settings')}>
              <Status />
              {status}
            </button>
            <button
              className="language"
              aria-label={t('切换到 English', 'Switch to 简体中文')}
              onClick={() => setLang(lang === 'zh' ? 'en' : 'zh')}
            >
              <Globe2 />
              {t('EN', '中文')}
            </button>
          </div>
        </div>
      </header>
      <main className="shell">
        {update && (
          <button
            className="warning"
            disabled={saving || busy || tab === 'Review'}
            onClick={() => void updateServiceWorker(true)}
          >
            {tab === 'Review'
              ? t('结束复习后可更新', 'Update available after review')
              : t('新版本已就绪，轻点更新', 'Update available. Tap to reload.')}
          </button>
        )}
        {error && (
          <div role="alert" className="warning">
            {label(error.code)} {error.detail}
            <button className="icon" aria-label={t('关闭', 'Close')} onClick={clear}>
              <X />
            </button>
          </div>
        )}
        {ready ? (
          tab === 'Today' ? (
            <Today open={open} />
          ) : tab === 'Library' ? (
            <Library open={open} />
          ) : tab === 'Review' ? (
            <Review />
          ) : (
            <Settings key={deck.connection.source} />
          )
        ) : (
          !error && <p>{t('正在打开庭园…', 'Opening the garden…')}</p>
        )}
        {card && <Detail card={card} close={() => setDetail(undefined)} />}
      </main>
    </>
  )
}
function Root() {
  const app = useGarden()
  return (
    <Language.Provider value={app.lang}>
      <Garden.Provider value={app}>
        <App />
      </Garden.Provider>
    </Language.Provider>
  )
}
createRoot(document.getElementById('root')!).render(<Root />)
