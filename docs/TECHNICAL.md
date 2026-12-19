# ことばの庭 · 技术文档

[使用说明](../README.md) · [Notion 设置](NOTION_SETUP.md) · [导出和恢复](#导出和恢复) · [验证与发布](#验证与发布)

一款适合 iPhone 和桌面的日语复习 PWA。ChatGPT 通过现有 Notion 连接器整理课程，应用直接读取 Cards 数据源并回写复习进度。全部应用资源在本地打包，无代理、账号后端、OpenAI API 或分析服务。

## 本地运行

使用 Node 24.16.0（见 [.nvmrc](../.nvmrc)）和 npm。开发及自动化测试都不需要 Notion 凭据。

```sh
git clone https://github.com/mdw771/kotoba-no-niwa-app.git
cd kotoba-no-niwa-app
npm ci
npm run dev
```

开发入口为 [localhost:5173/kotoba-no-niwa/](http://localhost:5173/kotoba-no-niwa/)。离线功能请用生产预览测试。

```sh
npm run lint
npm run typecheck
npm test
npm run build
npm run preview
```

生产预览默认使用 [localhost:4173/kotoba-no-niwa/](http://localhost:4173/kotoba-no-niwa/)。不同域名、端口、浏览器及独立安装环境可能拥有各自的本地数据。先以相同地址联网打开一次，等应用资源缓存完成，真实卡片还需至少一次完整同步。

## 项目结构

| 入口 | 职责 |
| --- | --- |
| [src/main.tsx](../src/main.tsx)、[src/features](../src/features) | React 界面、复习与预览、语言切换、语音和更新提示 |
| [src/useGarden.ts](../src/useGarden.ts) | 应用状态、前台刷新、切换数据源和跨标签页通知 |
| [src/domain](../src/domain) | 类型、每日队列、FSRS 适配与状态校验 |
| [src/data/codec.ts](../src/data/codec.ts)、[notion.ts](../src/data/notion.ts) | Notion 属性映射、分页、请求限速和调度字段写入 |
| [src/data/store.ts](../src/data/store.ts)、[recovery.ts](../src/data/recovery.ts) | IndexedDB 迁移、事务、导出和待同步事件恢复 |
| [src/sync/sync.ts](../src/sync/sync.ts) | 按数据源协调写入、读回验证与冲突处理 |
| [vite.config.ts](../vite.config.ts) | 构建路径、生产 CSP、应用清单和 Workbox 预缓存 |

原始插图和图标可用 `node scripts/art.mjs` 重新生成。常规构建直接使用 [public](../public) 中的资源。朗读调用浏览器的 `speechSynthesis`，以 `ja-JP` 为首选，语速 0.9。设备决定语音可用性及是否依赖网络。

## 数据和同步

### 卡片与调度

每个 Notion 页面对应一个回忆目标。以数据源 ID 和页面 UUID 定位本地卡片，语义 Key 仅用于查重。字段类型与枚举见 [建表说明](NOTION_SETUP.md)。应用只更新以下八列，新增卡片时这些列留空。

| 属性 | 内容 |
| --- | --- |
| Next Review、Last Reviewed | 到期和评分的 UTC 时间 |
| Last Rating、Review Count、Lapses | 最近评分、累计评分次数、调度器判定的遗忘次数 |
| Review Revision、Last Review ID | 递增的版本和最后一次评分的 UUID |
| SRS State | 包含 schemaVersion、包版本、模型配置、操作信息和完整调度器卡片的 JSON |

默认使用 [ts-fsrs 6.0.1](https://github.com/open-spaced-repetition/ts-fsrs) 的 FSRS-7、固定目标保持率 90%、关闭随机扰动。先按到期时间复习，再按创建时间学习新卡。每天默认最多 10 张新卡，可设为 0。单轮上限默认为 0，表示不限。日期分组按本地日历，复习时间以 UTC 保存。今日和本周统计基于本机已持久化的评分事件，不跨设备同步完整历史。

应用在加载卡片时检查日期、计数、版本和操作标识的一致性。升级调度器时要考虑旧状态迁移。未知版本会阻止该卡评分，请勿清空 SRS State 来绕过校验。

### 下载和写回

应用固定使用 [Notion API 2026-12-01](https://developers.notion.com/guides/get-started/upgrade-guide-2026-12-01)。查询逐列传入 `filter_properties`，检查所有分页和 [不完整标记](https://developers.notion.com/reference/query-a-data-source)。完整快照才替换内容。缺失必填字段、调度数据损坏或版本不支持的行保留在卡片库中，暂停评分，点击查看原因。重复 Key 标记供人工检查。库中「到期」与「新卡」展示全部对应状态，首页新卡数受每日限额约束。

IndexedDB 数据库 `kotoba-no-niwa` 使用版本 2。每次评分在同一事务中更新 cards、追加 history 并向 outbox 写入完整的调度结果。演示模式只使用本地数据，不进入 outbox。

1. 以入队顺序处理每张卡，先 GET 页面并核对所属数据源。若操作 ID 和调度结果均已匹配，直接确认。
2. 否则核对评分前的 Review Revision 和 Last Review ID。匹配时，向该页面发送一次含八列结果的 PATCH。
3. 响应丢失或无法确认时，先读回并比对。再次尝试时使用已保存的操作 ID、时间戳和计算结果。
4. 若服务器进度已改变或页面消失，保留本地操作并阻止该卡的后续写入。

打开应用、进入前台、恢复联网和手动同步都会触发完整拉取，前提是当前有令牌。请求串行执行，按照 [请求限制](https://developers.notion.com/reference/request-limits) 退避。服务暂时不可用时，待同步事件留在本机。冲突只阻塞对应卡片。先导出，再在设置中比较服务器和本机记录，确认无误后可放弃此卡的本地修改。缺失页面应先检查访问权限。

**请一次只用一台设备复习。** 同源标签页使用 Web Locks，缺失时使用本地租约。Notion 的读后更新没有原子条件写入，无法排除多设备并发覆盖。ChatGPT 可同时更新独立的知识字段。

## 导出和恢复

「设置 → 导出数据」可下载版本化 JSON，支持的设备还可通过系统分享存到「文件」。包含本浏览器所有数据源的卡片、已确认与本地调度状态、待同步事件和本地历史，不含凭据。请将导出文件当作私人资料保存。不要把它传到公开仓库。

若丢失设备缓存，先连接同一数据源，完整同步以取回已上传的卡片。要从可信的旧导出中补回尚未上传的评分，请关闭其他标签页，点「忘记连接，保留卡片」，展开「恢复待同步记录」，选择文件并核对卡片数与事件数。确认只会写入本地。检查完再主动连接以同步。

恢复仅支持版本 1、最多 50 MB 的同一 Notion 数据源的待同步事件。目标数据源已有待同步操作、版本链不一致、已发生冲突或文件损坏时拒绝导入。请保留原始文件，核对对应页面的 Last Review ID 和 Review Revision，再决定是否需要人工修复。工具不会覆盖知识内容、导入已同步历史、替换连接配置或重放过期事件。演示卡可在设置重置。

## 安装与安全边界

在 iPhone Safari 打开可信的 HTTPS 站点，轻点「分享 → 添加到主屏幕」。从主屏幕启动并同步后再尝试离线。应用更新需要在复习结束后确认。浏览器可能回收存储，未同步事件可能丢失。不要依赖 iOS 后台同步。定期导出，并在换设备前检查待同步数。

令牌默认只保留在内存。「记住」使用浏览器 IndexedDB 明文保存，同源脚本有能力读取。请只访问自己信任的站点，使用最小权限。GitHub Pages 的同一主机下不同项目路径共享源，建议使用独立可信来源。生产 CSP 限制连接目标，服务工作线程只预缓存静态资源。Notion 服务、免费额度及设备存储均无可用性保证。此项目不会自动购买或升级服务。

## 验证与发布

关闭占用 4173 端口的预览后运行。以下命令使用 macOS 或 Linux shell。

```sh
npm run build
PLAYWRIGHT_SKIP_BROWSER_GC=1 npx playwright install chromium webkit
npm run test:e2e
PW_WEBKIT=1 npm run test:e2e
npm run probe
```

若已安装 Google Chrome，可用 `PW_CHANNEL=chrome npm run test:e2e` 和 `PW_CHANNEL=chrome npm run probe`。端到端测试使用模拟接口。probe 单独用无效占位认证请求 Notion 的 users/me，预期浏览器能读到 401。此检查无法证明对真实工作区有读写权限。

### 手动验收

- 在已授权的独立测试库中，用 ChatGPT 编辑一条测试卡，检查同步后的正反面、日语、中文和多段文本。若有足够的测试行，再检查跨越 100 行的分页。
- 首次完整同步后断网，评分一次，确认本机保存后重载。联网后检查 Notion 的八个调度字段、时间精度和时区。再次同步时计数和版本不应重复增加。
- 通过连接器改写讲解并同步，确认复习进度不变。
- 在真实 iPhone 上检查主屏幕安装、冷启动后离线评分、联网同步、日语语音、分享文件和更新提示。桌面 WebKit 与窄视口模拟不能代替真机。

### 当前线上站点

[打开ことばの庭](https://mdw771.github.io/kotoba-no-niwa/) · [静态发布仓库](https://github.com/mdw771/kotoba-no-niwa)

源码维护在 [kotoba-no-niwa-app](https://github.com/mdw771/kotoba-no-niwa-app)。推送源码不会自动更新线上站点。Pages 从独立静态仓库的 `main` 分支根目录发布，仓库只放 `dist/` 的内容和空文件 `.nojekyll`。源码、笔记和本地数据不随站点发布。不要把源码目录直接推到此仓库。首次从本地预览切换到线上时，需要在新地址重新连接 Notion。先在原地址同步或导出未上传的复习记录。

更新时从本地项目根目录运行下列命令。使用独立的临时克隆，检查变动只有预期静态资源，再执行最后的提交和推送。若远端出现其他文件，先核对用途。

```sh
npm run lint && npm test && PAGES_BASE=/kotoba-no-niwa/ npm run build &&
site=$(mktemp -d) &&
git clone --branch main --single-branch https://github.com/mdw771/kotoba-no-niwa.git "$site" &&
rsync -a --delete --exclude=.git --exclude=.nojekyll dist/ "$site/" &&
git -C "$site" status --short
```

```sh
git -C "${site:?}" add -A &&
git -C "$site" commit -m "Update Kotoba no Niwa static site" &&
git -C "$site" push origin main
```

### 在其他仓库构建

默认基路径为 /kotoba-no-niwa/。可以设置 `PAGES_BASE=/repo-name/ npm run build`，保留两端斜线。应用在同一入口内切换页面，无需服务端路由。若使用包含源码的仓库，可在 GitHub Pages 的 Source 选择 GitHub Actions，手动运行 Publish Kotoba no Niwa。工作流按仓库名设定项目路径，只发布 dist。用户站点或独立域名根目录应将工作流的 PAGES_BASE 改为 /。不要添加 Notion Secrets。参考 [GitHub Pages 工作流](https://docs.github.com/en/pages/getting-started-with-github-pages/using-custom-workflows-with-github-pages) 和 [使用限制](https://docs.github.com/en/pages/getting-started-with-github-pages/github-pages-limits)。
