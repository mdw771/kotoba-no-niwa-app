import { createContext, useContext } from 'react'
import type { Lang } from './domain/model'
export const Language = createContext<Lang>('zh')
const messages: Record<string, [string, string]> = {
  Today: ['今日', 'Today'],
  Library: ['卡片库', 'Library'],
  Review: ['复习', 'Review'],
  Settings: ['设置', 'Settings'],
  Vocabulary: ['词汇', 'Vocabulary'],
  Grammar: ['语法', 'Grammar'],
  Contrast: ['辨析', 'Contrast'],
  Mistake: ['错题', 'Mistake'],
  Unclassified: ['未分级', 'Unclassified'],
  Again: ['忘记', 'Again'],
  Hard: ['困难', 'Hard'],
  Good: ['记得', 'Good'],
  Easy: ['轻松', 'Easy'],
  new: ['新卡', 'New'],
  due: ['到期', 'Due'],
  later: ['未到期', 'Upcoming'],
  Suspended: ['已暂停', 'Suspended'],
  Active: ['启用', 'Active'],
  demo: ['演示模式', 'Demo mode'],
  offline: ['离线', 'Offline'],
  sync: ['立即同步', 'Sync now'],
  busy: ['同步中…', 'Syncing…'],
  pending: ['待同步', 'pending'],
  saved: ['已保存', 'Saved'],
  conflict: ['同步冲突', 'Sync conflict'],
  duplicate: ['重复的 Key', 'Duplicate key'],
  missing: ['已移除或不可用', 'Removed or unavailable'],
  file: ['导出文件格式或复习数据无效。', 'Invalid export format or review data.'],
  dirty: [
    '此数据源还有待同步记录，请先处理。',
    'Resolve existing pending reviews for this source first.',
  ],
  noEvents: ['文件中没有此数据源的待同步记录。', 'No pending reviews for this source in the file.'],
  auth: ['令牌无效或已过期，请重新连接。', 'Invalid or expired token. Reconnect in Settings.'],
  denied: [
    '缺少权限，请检查集成的读取和更新权限。',
    'Check the integration’s read and update permissions.',
  ],
  notFound: [
    '找不到资源。请检查 ID 类型，并确认页面已共享给集成。',
    'Resource not found. Check the ID type and share the page with the integration.',
  ],
  blocks: [
    '工作区已达到内容块上限，请检查 Notion 套餐。',
    'Workspace block limit reached. Check your Notion plan.',
  ],
  rateLimit: ['Notion 请求过多，请稍后再同步。', 'Notion rate limit reached. Try syncing later.'],
  network: ['网络中断，请联网后重试。', 'Connection interrupted. Retry when online.'],
  service: ['Notion 暂时不可用，请稍后同步。', 'Notion is unavailable. Sync again later.'],
  badId: [
    '请输入 32 位或带连字符的 UUID，不要填写视图链接。',
    'Enter a 32-digit or hyphenated UUID, not a view URL.',
  ],
  invalidRequest: [
    'Notion 拒绝了请求，请核对 ID 类型和属性设置。',
    'Notion rejected the request. Check the ID type and schema.',
  ],
  source: [
    '数据源不匹配，请确认选择了 Cards 数据源。',
    'Source mismatch. Select the Cards data source.',
  ],
  schema: ['请修正以下属性类型或选项', 'Fix these properties or options'],
  fields: ['请补全或修正属性', 'Missing or invalid fields'],
  partial: ['下载不完整，保留了之前的卡片。', 'Incomplete download. Previous cards retained.'],
  tooLarge: ['复习记录超出 Notion 大小限制。', 'Review exceeds Notion size limits.'],
  state: [
    '复习数据不一致，请导出并检查 Notion 记录。',
    'Inconsistent review data. Export and check the Notion row.',
  ],
  version: [
    '不支持此调度版本，请先导出数据。',
    'Unsupported scheduler version. Export your data first.',
  ],
  clock: ['时间异常，请检查设备时钟。', 'Invalid review time. Check the device clock.'],
  stale: ['卡片有变动，请重新打开。', 'Card changed. Reopen it to continue.'],
  storage: [
    '本地存储失败，请检查浏览器权限和空间。',
    'Local storage failed. Check browser permissions and free space.',
  ],
  export: ['导出数据', 'Export data'],
  exportFail: ['导出失败，请重试或改用下载。', 'Export failed. Retry or use Download.'],
  speech: [
    '无法播放，请检查系统的日语语音和网络。',
    'Playback failed. Check your Japanese voice and connectivity.',
  ],
  connect: ['连接 Notion', 'Connect Notion'],
  start: ['开始复习', 'Start review'],
  continue: ['继续复习', 'Continue review'],
  empty: ['暂无待复习卡片', 'All caught up'],
  back: ['返回', 'Back'],
}
export function useText() {
  const lang = useContext(Language)
  const t = (zh: string, en: string) => (lang === 'zh' ? zh : en)
  function label(key: string) {
    const [code, detail] = key.split('|')
    const pair = messages[code]
    return (pair ? t(...pair) : code) + (detail ? ' · ' + detail : '')
  }
  const date = (
    value: string | Date,
    options: Intl.DateTimeFormatOptions = {
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    },
  ) => new Intl.DateTimeFormat(lang === 'zh' ? 'zh-CN' : 'en-US', options).format(new Date(value))
  return { t, label, date, lang }
}
