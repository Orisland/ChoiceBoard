# ChoiceBoard

ChoiceBoard 是 Cursor 插件。它在对话里放一块点选卡片，用来拍板一轮方案：点选项、写原因、整轮再补一句，一次交回。

插件标识是 `choice-board`（市场要求小写，并用连字符）。界面和文档里的「选择板」就是这块卡片。

## 安装

本机安装 Node.js 18 或更高，并确认终端里能直接运行 `node`。

审核通过、出现在 Cursor 官方市场之后：

1. 打开侧边栏 Customize，搜索 ChoiceBoard，安装到当前用户。
2. 按 `Ctrl+Shift+P`，运行 `Developer: Reload Window`。
3. 回到 Customize，确认插件 ChoiceBoard 已出现，工具服务 `choice-board` 处于打开状态。

市场安装使用仓库里已经构建好的 `server/dist`，不用在自己的电脑上再构建。审核期间，或要改代码时，按 [docs/使用说明.md](docs/使用说明.md) 从源码安装。日常用法、设置和决策记录也在这份说明里。

## 装上之后有什么

- 一条始终生效的规则：一轮里要在两个及以上方案中拍板时，打开选择板。
- 两个技能：`choice-board`、`review-triage`。
- 两条命令：`/choice-board`、`/review-triage`。
- 一个工具服务：由本机的 `node` 以标准输入输出启动，把卡片嵌进对话。

界面支持六种语言（简体中文、繁体中文、英语、日语、法语、德语），默认跟随系统的 Windows 显示语言，可在设置里切换。设置写在用户目录的 `.cursor/choice-board/settings.json`。作答记录写在当前工作区的 `docs/decisions`，可以在设置里关掉。

## 许可证

[MIT](LICENSE)。

## For reviewers

ChoiceBoard is a Cursor plugin that turns one round of decisions into an in-chat card. The user picks an option, writes a reason, and submits once. The reply returns to the chat as the next user message.

- Manifest: `.cursor-plugin/plugin.json`. Plugin id `choice-board`, display name ChoiceBoard. Logo: `assets/logo.svg`.
- License: MIT. Runtime dependencies in the lockfile are MIT or Apache-2.0.
- Runtime: Node.js 18 or newer on `PATH`. The stdio server is the committed bundle `server/dist/index.js`. Marketplace install does not run a build, and the repo contains no secrets or credentials.
- Local files it writes: decision logs under the workspace `docs/decisions/`, and settings under the user profile `.cursor/choice-board/settings.json`. The settings panel can turn the decision log off.
- An always-applied rule tells the agent to open the card when a turn needs a choice among two or more options.
- Six UI languages (Simplified and Traditional Chinese, English, Japanese, French, German), defaulting to the Windows display language; messages sent to the model stay in Chinese.
- Usage and configuration: [docs/使用说明.md](docs/使用说明.md).
