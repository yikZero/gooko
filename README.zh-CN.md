<div align="center">

<img src=".github/readme/logo.png" alt="" width="96">

# Gooko

**你的 AI 一直在**

住在你自己的电脑上，写代码，也管日常琐事。

[Mac](#mac) · [iPhone](#iphone) · [服务端](#服务端) · [让 AI 帮你装](#让-ai-帮你装) · [English](README.md) · 简体中文

<sub>macOS 15+（Apple 芯片）· Linux 服务端 · iPhone（准备中）· Apache 2.0</sub>

</div>

<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset=".github/readme/zh-CN/home-dark.webp">
    <img src=".github/readme/zh-CN/home-light.webp" alt="Mac 上的 Gooko：晚上交代的 bug 早上已经修好，还有一件事等你定，接着又帮忙找好了周六的蛋糕" width="960">
  </picture>
</p>

晚上交代一件事，早上来看结果。只要电脑开着，关掉应用它也照样干活，要你拿主意时才来找你。Gooko 基于 [Pi](https://github.com/earendil-works/pi)，用你已有的模型账号。

## 能做什么

### 记得住事的助手

一段对话一直聊下去，不用每次从头讲起。重要的事它会记下来，夜里自己整理。你还可以再加几个助手，比如一个管调研、一个管家里，性格和记忆各是各的。

### 从一句话到一个 PR

说清楚 bug 或者想法，Gooko 就在一份单独的代码副本里动手，做完在 GitHub 上提 PR。检查没过、有人提了意见，它会接着改。什么时候合并，你说了算。

<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset=".github/readme/zh-CN/coding-dark.webp">
    <img src=".github/readme/zh-CN/coding-light.webp" alt="一个做完的任务：Safari 导出为什么没反应、怎么修的，中途一项没过的检查也改好了，旁边是改动的文件和合并 PR 的按钮" width="880">
  </picture>
</p>

### 要你处理的，都在一处

等你回答的问题、等你合并的 PR、等你看的草稿，都在收件箱里。其他的事说一声就行：“每周五十点整理反馈”，它到点就做；“审核过了告诉我”，它会一直留意到有结果。

<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset=".github/readme/zh-CN/tasks-dark.webp">
    <img src=".github/readme/zh-CN/tasks-light.webp" alt="收件箱：三件事等你，两条新回复，一条建议，一个任务正在进行" width="880">
  </picture>
</p>

### 在 iPhone 上接着用

出门也是同样的对话。可以直接说话输入，在通知里回复，也可以从别的 App 分享给它。iPhone 应用还没有上架，目前需要[自己构建](apps/ios/README.md)。

<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset=".github/readme/zh-CN/ios-dark.webp">
    <img src=".github/readme/zh-CN/ios-light.webp" alt="三台 iPhone：助手列表，和 Mac 上同一段的 Gooko 对话，还有未完成的任务，等你处理的排在最前" width="880">
  </picture>
</p>

### 还有这些

- **接上你的工具**：可以连接 MCP 服务、添加技能。你允许之后，它还能操作浏览器和 Mac 应用。
- **随时插话**：它干到一半你也可以发消息，它会先看完再继续。
- **在 Mac 上随手就用**：在通知里直接回复，或者把文件拖到程序坞的图标上。
- **收好你的密钥**：API 密钥加密保存，不会出现在聊天记录里。
- **和家人一起用**：几个人可以共用一台电脑，助手、记忆和对话各归各的。

## 安装

| | 需要什么 | 怎么装 |
|---|---|---|
| [**Mac**](#mac) | Apple 芯片，macOS 15 或更高版本 | [下载 Gooko.dmg](https://github.com/yikZero/gooko/releases/latest/download/Gooko.dmg) |
| [**iPhone**](#iphone) | iOS 26 或更高版本，并且有一台电脑装了 Gooko | 目前需要自己构建 |
| [**服务端**](#服务端) | 一台常开的 Mac mini 或 Linux 机器 | 一行命令 |

拿不准就先装 Mac 应用，它什么都带了。

> [!IMPORTANT]
> Gooko 里的助手对运行它的系统账号有**完全访问权限**，包括文件、命令和已登录的服务，没有沙盒。
> 对话和记忆保存在你自己的电脑上，每次请求需要的内容会发给你选择的模型服务。
> 安装前请先读 [SECURITY.md](SECURITY.md)。Gooko 还在早期开发阶段，变化会比较频繁。

订阅账号能不能在 Gooko 这类第三方应用里使用，由各家服务的条款决定，请先确认。

### Mac

1. [下载 Gooko.dmg](https://github.com/yikZero/gooko/releases/latest/download/Gooko.dmg)，打开后把 Gooko 拖进「应用程序」。
2. 打开 Gooko，点**开始使用**，再点**启用后台服务**。
3. 登录一家模型服务，比如 Anthropic、OpenAI 或 Google，也可以沿用电脑上已有的 Pi。

之后它会自己更新。有些功能要用到 Git、GitHub CLI 等[其他工具](docs/install.md#tools-some-features-need)。

### iPhone

应用还没有上架，目前需要[用 Xcode 自己构建](apps/ios/README.md)。装好后和电脑配对：在 Mac 上打开「设置 → 电脑与设备 → 配对新设备」，用手机扫二维码。

### 服务端

在一台常开的电脑上只装服务端，你的 Mac 睡着了 Gooko 也照样干活：

```bash
curl -fsSL https://github.com/yikZero/gooko/releases/latest/download/install-server.sh | sh
~/.local/bin/gooko-server pair
```

然后在 Mac 应用里选**连接到另一台电脑**，输入 6 位数字和地址。在家里的网络能用，出门时可以走 Tailscale 这样的私有网络。Linux 机器会先问你[让设备怎么连进来](docs/server.md#who-can-reach-it)。

### 让 AI 帮你装

把这段话发给能在你电脑上运行命令的 AI，比如 Claude Code 或 Codex：

```text
帮我装好 Gooko。先读 https://raw.githubusercontent.com/yikZero/gooko/main/docs/agent-install.md，照着里面的步骤做，动手安装之前先问我。
```

它会先问你装在哪台电脑上，剩下的它来做。登录模型和输入配对码由你自己来。

## 它是怎么工作的

<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset=".github/readme/zh-CN/map-dark.webp">
    <img src=".github/readme/zh-CN/map-light.webp" alt="Mac 和 iPhone 应用连接 Gooko 服务端，服务端保存对话、记忆、任务和定时任务，并使用你的模型账号、GitHub 和工具" width="880">
  </picture>
</p>

干活的是服务端，应用只是看它的窗口。服务端可以就装在你用的这台 Mac 上，也可以放在另一台常开的电脑上。连接全程加密，每台设备配对一次就行。

## 由来

最初我每天在用 Grok Bot 的主助手。有天夜里在巴厘岛听见大壁虎（gecko）叫，就有了 Gooko 这个名字。后来受够了云端助手不稳定、不能换模型、聊天记录也不归自己，便基于 Pi，把私人助手和写代码合成了自己电脑上的一套循环。它自己往前推进的方式，受了 [dsh-superagent-prototype](https://github.com/deepseek-ai/dsh-superagent-prototype) 的启发。我自己每天用它干活，边用边改了一个月，现在分享出来。

## 文档

文档目前只有英文。

| 我想 | 看这里 |
|---|---|
| 安装、卸载，或者查看数据存在哪里 | [docs/install.md](docs/install.md) |
| 不装应用，只运行服务 | [docs/server.md](docs/server.md) |
| 让 AI 帮忙安装 | [docs/agent-install.md](docs/agent-install.md) |
| 从 Raycast 或别的应用打开 Gooko | [docs/links.md](docs/links.md) |
| 让助手用自己的 GitHub 身份 | [docs/github-app.md](docs/github-app.md) |
| 了解怎么更新 | [docs/update.md](docs/update.md) |
| 了解它会记住什么 | [docs/memory.md](docs/memory.md) |
| 了解它怎么自动处理任务与 PR | [docs/follow-ups.md](docs/follow-ups.md) |
| 和别人共用一台电脑 | [docs/multi-user.md](docs/multi-user.md) |
| 构建 iOS 应用 | [apps/ios/README.md](apps/ios/README.md) |
| 看它怎么用 Pi，跑一个例子 | [docs/pi.md](docs/pi.md) |
| 了解整体结构 | [docs/architecture.md](docs/architecture.md) |

## 参与贡献

欢迎提 issue 和 PR，改动较大时请先开一个 issue 聊聊。先看 [CONTRIBUTING.md](CONTRIBUTING.md) 和[行为准则](CODE_OF_CONDUCT.md)。运行 `pnpm demo`，不用登录就能打开一个带示例数据的 Gooko。

## 许可

[Apache License 2.0](LICENSE)。Gooko 的名称、图标和角色形象不在许可范围内，见 [TRADEMARKS.md](TRADEMARKS.md)，里面也写了 fork 需要改什么。部分界面组件和图标有各自的许可，见 [NOTICE](NOTICE)。
