<div align="center">

<img src=".github/readme/logo.png" alt="" width="96">

# Gooko

**Your AI stays on**

A private assistant on your own computer, for code and everyday life.

[Mac](#mac) · [iPhone](#iphone) · [Server](#server) · [Let your AI install it](#let-your-ai-install-it) · English · [简体中文](README.zh-CN.md)

<sub>macOS 15+ on Apple silicon · Linux server · iPhone (in preparation) · Apache 2.0</sub>

</div>

<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset=".github/readme/en/home-dark.webp">
    <img src=".github/readme/en/home-light.webp" alt="Gooko on the Mac: a bug handed over in the evening is fixed by the morning, with one question left to answer, and then Gooko finds a cake for Saturday" width="960">
  </picture>
</p>

Ask for something in the evening, and read how it went in the morning. Gooko keeps working with its apps closed, as long as
the computer is on, and comes to you when a decision is yours. It is built on [Pi](https://github.com/earendil-works/pi)
and uses the model accounts you already have.

## What you get

### An assistant that remembers

You have one long conversation instead of a new chat every time. Gooko writes down what matters and tidies its notes at
night. You can add more assistants, for research or for things at home, each with its own personality and memory.

### From a sentence to a pull request

Describe a bug or an idea, and Gooko works on it in a separate copy of your code. It opens a pull request on GitHub, fixes
checks that fail and answers review comments. You decide when to merge.

<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset=".github/readme/en/coding-dark.webp">
    <img src=".github/readme/en/coding-light.webp" alt="A finished task: what was wrong in Safari, how it was fixed and a check that failed on the way, with the changed files beside it and a button to merge the pull request" width="880">
  </picture>
</p>

### What needs you, in one place

The Inbox holds the questions to answer, the pull requests to merge and the drafts to read. For the rest, say “every Friday
at ten” or “tell me when the app is approved”, and Gooko does it on time or keeps checking until it has an answer.

<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset=".github/readme/en/tasks-dark.webp">
    <img src=".github/readme/en/tasks-light.webp" alt="The Inbox: three things waiting for you, two new replies, one suggestion, and one task running" width="880">
  </picture>
</p>

### On your iPhone too

It’s the same conversations, wherever you are. Speak instead of typing, reply from a notification, or share something from
another app. The iPhone app is not in the App Store yet, so for now you [build it yourself](apps/ios/README.md).

<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset=".github/readme/en/ios-dark.webp">
    <img src=".github/readme/en/ios-light.webp" alt="Three iPhones: the assistants, the same conversation with Gooko as on the Mac, and the open tasks with those waiting on you first" width="880">
  </picture>
</p>

### And also

- **Your tools:** Connect MCP servers and add skills. With your permission, Gooko can use your browser and Mac apps.
- **Change your mind:** Write while Gooko is working, and it reads that before it goes on.
- **Close at hand on the Mac:** Reply in a notification, or drop a file on the Dock icon.
- **Your keys:** Save API keys encrypted, so that they stay out of your chats.
- **Your family:** Several people can share one computer, each with their own assistants, memory and conversations.

## Install

| | What you need | How |
|---|---|---|
| [**Mac**](#mac) | Apple silicon, macOS 15 or later | [Download Gooko.dmg](https://github.com/yikZero/gooko/releases/latest/download/Gooko.dmg) |
| [**iPhone**](#iphone) | iOS 26 or later, and Gooko on a computer | Build it yourself for now |
| [**Server**](#server) | A Mac mini or a Linux machine that stays on | One command |

Start with the Mac app if you are not sure: it has everything in it.

> [!IMPORTANT]
> Agents in Gooko have **full access** to the files, commands and logins of the account they run as. There is no sandbox.
> Your conversations and memory stay on your computer, and what a request needs is sent to the model provider you chose.
> Read [SECURITY.md](SECURITY.md) before you install it. Gooko is in early development and changes often.

Whether a subscription may be used from an app like Gooko is up to each provider, so check the terms of yours.

### Mac

1. [Download Gooko.dmg](https://github.com/yikZero/gooko/releases/latest/download/Gooko.dmg), open it and drag Gooko to Applications.
2. Open Gooko, choose **Get started**, then **Set up**.
3. Sign in to a model provider, such as Anthropic, OpenAI or Google, or keep using the Pi you already have.

It updates itself from then on. Some features need [other tools](docs/install.md#tools-some-features-need), such as Git
or the GitHub CLI.

### iPhone

The app is not in the App Store yet, so for now you [build it with Xcode](apps/ios/README.md). Then pair it: on the Mac,
**Settings → Computer & devices → Pair new device** shows a QR code to scan.

### Server

Install only the server on a computer that stays on, and Gooko goes on working while your Mac sleeps:

```bash
curl -fsSL https://github.com/yikZero/gooko/releases/latest/download/install-server.sh | sh
~/.local/bin/gooko-server pair
```

In the Mac app, choose **Connect to another computer** and type the 6 digits and the address. It works at home, or anywhere
through a private network such as Tailscale. A Linux machine asks you first [how your devices may reach
it](docs/server.md#who-can-reach-it).

### Let your AI install it

Paste this to an agent that can run commands on your computer, such as Claude Code or Codex:

```text
Set up Gooko for me. Read https://raw.githubusercontent.com/yikZero/gooko/main/docs/agent-install.md and follow it. Ask me before you install anything.
```

It asks where Gooko should run and does the rest. You sign in to your model and type the pairing code yourself.

## How it fits together

<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset=".github/readme/en/map-dark.webp">
    <img src=".github/readme/en/map-light.webp" alt="The Mac and iPhone apps connect to the Gooko server, which keeps chats, memory, tasks and schedules, and works with your model account, GitHub and your tools" width="880">
  </picture>
</p>

The server does the work, and the apps are windows onto it. It can run on the Mac you use, or on another computer that you
leave on. Connections are encrypted, and each device is paired once.

## Why Gooko

It began with Grok Bot’s primary bot, which I used every day. The name came one night in Bali, with the geckos
calling. But the cloud assistants I tried were unreliable, tied me to their models and kept my chats. So I put a personal assistant and
coding into one loop on my own computer, on top of Pi. The way it keeps itself going was inspired by
[dsh-superagent-prototype](https://github.com/deepseek-ai/dsh-superagent-prototype). After a month of using it for
everything and changing it as I went, I’m sharing it.

## Documentation

| I want to | Read |
|---|---|
| Install or remove Gooko, or see where my data lives | [docs/install.md](docs/install.md) |
| Run the server without the app | [docs/server.md](docs/server.md) |
| Have an AI agent install it | [docs/agent-install.md](docs/agent-install.md) |
| Open Gooko from Raycast or another app | [docs/links.md](docs/links.md) |
| Give assistants a GitHub account of their own | [docs/github-app.md](docs/github-app.md) |
| Know how updates work | [docs/update.md](docs/update.md) |
| Understand what it remembers | [docs/memory.md](docs/memory.md) |
| Know how it follows up on tasks | [docs/follow-ups.md](docs/follow-ups.md) |
| Share one computer with other people | [docs/multi-user.md](docs/multi-user.md) |
| Build the iOS app | [apps/ios/README.md](apps/ios/README.md) |
| See how it uses Pi, with an example to run | [docs/pi.md](docs/pi.md) |
| See how the pieces fit | [docs/architecture.md](docs/architecture.md) |

## Contributing

Issues and pull requests are welcome; please open an issue before a large change. Start with
[CONTRIBUTING.md](CONTRIBUTING.md) and the [Code of Conduct](CODE_OF_CONDUCT.md). `pnpm demo` opens the app with made-up
data, without a sign-in.

## License

[Apache License 2.0](LICENSE). The Gooko name, icon and characters are not covered: see [TRADEMARKS.md](TRADEMARKS.md),
which also says what a fork changes. Some interface components and icons have their own licenses: see [NOTICE](NOTICE).
