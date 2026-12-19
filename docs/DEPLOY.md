# 把「ことばの庭」发布到自己的 GitHub Pages

**简体中文** · [English](DEPLOY.en.md)

[返回使用说明](../README.md) · [下一步，连接 Notion](NOTION_SETUP.md)

[作者的演示站](https://mdw771.github.io/kotoba-no-niwa/)只用来体验示例卡。**请勿在演示站输入 Notion 令牌。** 正式使用前，按下面的步骤把应用发布到自己的 GitHub 账号下。整个过程可以在浏览器中完成，无需安装开发工具。

你需要一个 GitHub 账号。以下步骤使用公开仓库，适用于 GitHub Free。任何人都能打开发布的网址和查看仓库内容。只把应用文件放在仓库里，**切勿上传个人卡片、导出文件或令牌，也不用在 GitHub Secrets 中填写 Notion 令牌**。

## 1. 复制源码仓库

1. 登录 GitHub，打开 [kotoba-no-niwa-app 源码仓库](https://github.com/mdw771/kotoba-no-niwa-app)。
2. 点右上角 **Fork**。这会在你的账号下创建一份独立副本。请选择带 `-app` 的源码仓库，只有网页文件的演示仓库没有这套发布流程。
3. 在 **Owner** 选自己的账号，保留仓库名 `kotoba-no-niwa-app`，点 **Create fork**。
4. 查看新仓库左上角。仓库名前应当是**你的 GitHub 用户名**。下面的操作都在这份副本中完成。

## 2. 启用 Pages

打开自己仓库的 **Settings → Pages**。在 **Build and deployment** 下找到 **Source**，选择 **GitHub Actions**。仓库已包含发布流程，无需再选择模板或新建文件。

## 3. 发布应用

1. 在自己的仓库里点 **Actions**。若 GitHub 提示工作流尚未启用，请先查看 [发布流程文件](../.github/workflows/pages.yml)，确认信任后启用。
2. 在左侧选择 **Deploy to my GitHub Pages**，点 **Run workflow**。保留 `main` 分支，再点一次 **Run workflow**。
3. 打开这次运行记录。等到构建和部署都显示绿色对勾，点运行摘要里的 **打开个人站点**。也可以在 **Settings → Pages** 找到站点地址。

默认情况下，如果你的 GitHub 用户名是 `sakura`，站点地址会类似 `https://sakura.github.io/kotoba-no-niwa-app/`。以 GitHub 实际给出的网址为准。**请收藏自己的网址。**

## 4. 确认网址，再连接卡片

新站点也会显示五张示例卡，所以请看浏览器地址栏来确认站点归属。如果看到 `mdw771.github.io/kotoba-no-niwa/`，你仍在作者的演示站。请回到自己仓库的 **Settings → Pages** 重新打开。

打算在 iPhone 上使用时，用 Safari 打开自己的网址，点 **分享 → 添加到主屏幕**。从新图标启动，再按 [Notion 设置指南](NOTION_SETUP.md) 连接自己的卡片表。GitHub 发布流程无需访问 Notion。

## 更新和排查

- **如何升级？** 在自己的副本中检查上游改动，确认后点 **Sync fork → Update branch**，再重复第 3 步。同步代码不会自动发布。自定义过源码的用户请先检查是否存在合并冲突。
- **找不到 Run workflow？** 确认你在自己的源码副本中，已启用 Actions，并在左侧选中了上述工作流。
- **构建或发布失败？** 先核对第 2 步，再在 Actions 中展开报错步骤。若提示在作者仓库运行，请回到自己的副本。如果组织限制了 Actions 或 Pages，请联系管理员。
- **换过网址？** 不同站点的本地记录可能彼此隔离。迁移前先在旧的个人站点同步并导出数据，在新站点重新连接同一个 Notion 数据源。若曾误把令牌填入演示站，请在 Notion 中更换令牌，并清除旧连接。

[GitHub 的 Fork 指南](https://docs.github.com/en/pull-requests/how-tos/work-with-forks/fork-a-repo) · [配置 Pages](https://docs.github.com/en/pages/getting-started-with-github-pages/configuring-a-publishing-source-for-your-github-pages-site) · [手动运行工作流](https://docs.github.com/en/actions/how-tos/manage-workflow-runs/manually-run-a-workflow) · [同步副本](https://docs.github.com/en/pull-requests/how-tos/work-with-forks/syncing-a-fork)
