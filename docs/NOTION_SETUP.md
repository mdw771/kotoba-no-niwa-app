# 把自己的卡片接到「ことばの庭」

**简体中文** · [English](NOTION_SETUP.en.md)

[返回使用说明](../README.md) · [发布自己的站点](DEPLOY.md)

> **请先[部署到自己的 GitHub Pages](DEPLOY.md)。** 作者的站点仅供演示。请在自己的网址上完成连接，切勿把令牌粘贴到演示站或 GitHub。

初次设置建议在电脑上完成 Notion 的操作。如果打算用 iPhone 主屏幕上的应用复习，最后一步就在那台手机上做。

你只需要准备两样东西。**ID** 告诉应用去哪张表找卡片，**令牌** 让应用有权限读卡片、保存复习进度。ChatGPT 和复习应用分别连接 Notion。即使 ChatGPT 已经能帮你建表，应用仍然需要自己的令牌。

## 第一步 在 Notion 里准备卡片表

已经有按下面格式建立的 Cards 表？直接去[第二步](#第二步-复制卡片表的-id)。

先在 Notion 新建一个名为「ことばの庭」的空白页面，专门放日语卡片。如果你的 ChatGPT 已经能在 Notion 中创建数据库，把下面整段复制给它，同时提供这个页面的链接。**不要提供令牌。**

```text
请使用你已连接的 Notion，在我指定的「ことばの庭」页面下查找 Cards 数据库。
如果还没有，就在这个页面下创建它。不要在其他位置另建同名数据库。
如果已经存在，先检查各列和选项。发现不兼容的地方，请先告诉我，不要删除或覆盖数据。
每行是一张卡。请按以下英文名称、类型和选项建表，保留大小写和空格。

Name             title
Key              rich_text
Type             select        Vocabulary | Grammar | Contrast | Mistake
Front            rich_text
Back             rich_text
Reading          rich_text
Explanation      rich_text
Example          rich_text
Translation      rich_text
Error Note       rich_text
Tags             multi_select
JLPT             select        N5 | N4 | N3 | N2 | N1 | Unclassified
Source Date      date
Status           select        Active | Suspended
Added            created_time
Next Review      date
Last Reviewed    date
Last Rating      select        Again | Hard | Good | Easy
Review Count     number
Lapses           number
SRS State        rich_text
Review Revision  number
Last Review ID   rich_text

不要添加示例卡或填入任何评分。请核对实际创建的结果，分别告诉我数据库 ID
和 Cards 数据源 ID，并说明哪些步骤没有完成或无法验证。
```

<details>
<summary>想自己手动建表？点这里看列名和类型怎么选</summary>

在空白页中插入一个新的表格数据库。用上面清单的第一列作属性名，第二列选对应类型，最后一列用竖线分开的是单选选项。共 23 列。

| 清单中的类型 | Notion 中怎么选 |
| --- | --- |
| title | 把默认标题列重命名为 Name |
| rich_text | 文本 |
| select | 单选。Status 也要选单选，别选「状态」 |
| multi_select | 多选 |
| date | 日期 |
| created_time | 创建时间，由 Notion 自动填写 |
| number | 数字 |

所有列都要建好。平时可以在视图中隐藏最后八列，从 Next Review 到 Last Review ID，这些列由应用填写。

</details>

## 第二步 复制卡片表的 ID

如果 ChatGPT 已给出 **Cards 数据源 ID**，直接复制这串字符即可。也可以自己在 Notion 里找。

1. 打开 **Cards** 表，点表格右上角的设置菜单。
2. 选择 **管理数据源（Manage data sources）**，点 Cards 旁的 **···**。
3. 点 **复制数据源 ID（Copy data source ID）**。[Notion 官方示意图](https://developers.notion.com/reference/retrieve-a-data-source#finding-a-data-source-id)

如果手里只有 **数据库 ID**，也可以用。稍后在应用中选对应的 ID 类型。两种 ID 都是 32 位字母和数字的组合，有时带短横线。不要粘贴整个网址、外层「ことばの庭」页面的 ID 或网址里 `?v=` 后面的视图 ID。

## 第三步 给应用一把只能打开卡片表的钥匙

1. 登录 Notion，确认当前工作区里能看到 Cards。进入 [Notion 连接管理页](https://app.notion.com/developers/connections)，选择 **New connection**。
2. 起个容易辨认的名字，例如「日语复习」。认证方式选 **API token**，创建内部连接。如果没有创建权限，请联系工作区所有者。
3. 在 **Configuration** 中，只保留读取内容（Read content）和更新内容（Update content）权限。复习应用无需新增内容或读取用户信息。
4. 打开 **Content access → Edit access**，只选择 Cards 数据库。若只能选外层页面，确认该页面下只有学习资料，因为子页面也会继承访问权限。
5. 在连接设置中复制 **API token**。它就是应用里要填的「内部集成令牌」。只把它粘贴到你信任的应用页面。

界面名称有差异时，可对照 [Notion 官方的内部连接图解](https://developers.notion.com/guides/connections-and-tokens/internal-connections)。也可以打开 Cards 页面，在 **··· → Connections → Add connection** 里添加刚才创建的连接。

## 第四步 验证并同步

打开 GitHub 在你发布成功后给出的**个人站点网址**，确认地址属于自己的账号或域名，再进入 **设置 → 连接 Notion**。

1. 粘贴令牌。建议第一次先不勾选「在此设备记住令牌」。
2. 选 **数据源 ID** 或 **数据库 ID**，粘贴第二步对应的那串字符。
3. 点 **验证并同步**。如果出现多个数据源，选刚才建的 Cards。成功后会回到「今日」。

**连接成功但没有卡片？** 如果表是空的，这很正常。打开 Notion，在 Cards 里新增一行，照下表填五列，其余留空。已有相同内容时请跳过这一步。

| 列名 | 填写内容 |
| --- | --- |
| Name | いつの間にか |
| Key | vocabulary:いつの間にか:meaning |
| Type | Vocabulary |
| Front | いつの間にか |
| Back | 不知不觉间 |

回到应用点 **立即同步**，在「卡片库」搜索这个词。也可以用 [给 ChatGPT 的指令](AGENT_GUIDE.md) 让它帮你写卡。在应用里完成一次评分，等同步完成后，Notion 里的 Review Count 会增加，Next Review 会显示下次复习时间。

## 常见问题

| 遇到的情况 | 可以怎么做 |
| --- | --- |
| 提示找不到资源 | 确认 ID 类型选对了，检查第三步是否把 Cards 共享给了这个连接。 |
| 能看卡片，评分却一直待同步 | 检查更新内容的权限、网络和令牌。保留本地记录，重新连接后再同步。 |
| 提示属性有误 | 按提示核对列名、空格、大小写和选项。特别检查 Status 是否为单选。 |
| 卡片库有卡，但首页没有 | 查看下次复习时间、每日新卡上限、暂停状态和卡片的错误提示。 |
| 重新打开后要求输入令牌 | 默认只在本次打开时使用令牌。重新输入即可。若令牌泄露，请立即在 Notion 中更换并关闭所有标签页。 |
| 想断开连接 | 点「忘记连接，保留卡片」。本机卡片和待同步记录仍保留，共用设备请留意。 |
| 出现同步冲突 | 先导出数据，更新应用后点「立即同步」。已成功写入且核对一致的评分会自动解除冲突。若仍有冲突，请核对两边进度。只有确定要以 Notion 为准时才点「放弃本地修改」。[恢复说明](TECHNICAL.md#导出和恢复) |

如果所在工作区有限额，请参考 [Notion 工作区限制](https://developers.notion.com/reference/workspace-block-limits)。应用每次评分只更新原有卡片，不会自动购买服务。
