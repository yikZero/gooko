# Set up Gooko for someone

For an AI agent whose person asked it to install Gooko; a person installs it with the [README](../README.md#install).

Gooko is a private assistant that keeps working on the person's own computer. Its server does the work. The Mac and
iPhone apps are windows onto it. You run the commands. The person signs in to a model, and types the pairing code.

Follow the steps in order, and write to the person in their language. When a step fails, read its message: it says what to
do. Don't build from source, and don't change the system in ways this page does not name.

## 1. Look, then ask

Find out what this computer is, without changing anything:

```bash
uname -sm; id -un
sw_vers -productVersion 2>/dev/null                       # a Mac
getconf GNU_LIBC_VERSION 2>/dev/null; ps -p 1 -o comm=   # Linux: glibc and systemd
ls -d ~/.gooko /Applications/Gooko.app 2>/dev/null
```

If `~/.gooko` or Gooko.app is there, Gooko is installed already or was once. Delete and replace nothing: say so, and ask
what they want.

Then ask both of these in one message, and **wait for the answers**:

1. **Which computer should Gooko run on?** This one, or another that stays on, such as a Mac mini or a Linux machine? Tasks
   and schedules run only while that computer is awake. For another computer you need a way in, such as SSH.
2. **Is full access all right?** Gooko's assistants can read and change every file, run any command and use every login of
   the account Gooko runs as. There is no sandbox ([SECURITY.md](../SECURITY.md)).

| The computer Gooko runs on | Go to |
|---|---|
| A Mac the person works at, Apple silicon, macOS 15 or later | [2. The Mac app](#2-the-mac-app) |
| A Mac nobody sits at, Apple silicon, macOS 15 or later | [3. The server](#3-the-server) |
| Linux on x86-64 or ARM64, with glibc and systemd | [3. The server](#3-the-server) |
| An Intel Mac, an older macOS, Windows, Alpine | Gooko does not run there. Say so and stop |

## 2. The Mac app

Download it, check who signed it, and put it in Applications:

```bash
set -e
dir="$(mktemp -d)" && mkdir "$dir/dmg"
curl -fL -o "$dir/Gooko.dmg" https://github.com/yikZero/gooko/releases/latest/download/Gooko.dmg
hdiutil attach "$dir/Gooko.dmg" -nobrowse -readonly -mountpoint "$dir/dmg"
codesign --verify --deep --strict --test-requirement '=anchor apple generic and certificate leaf[subject.OU] = "648N996R87"' "$dir/dmg/Gooko.app"
ditto "$dir/dmg/Gooko.app" /Applications/Gooko.app
hdiutil detach "$dir/dmg"
open /Applications/Gooko.app
```

If `codesign` fails, stop and tell the person: the download is not Gooko's.

The rest is theirs, in the window that opened: **Get started**, then **Set up**, then sign in to a model provider. When they
say it is done, check it and go to [step 4](#4-finish):

```bash
"$HOME/.gooko/server/Gooko Server.app/Contents/Resources/gooko-server" doctor
```

## 3. The server

### Install it

Not as root: the assistants would have the whole machine. When a Linux machine only has root, ask before you make an
account for Gooko, then run this as root, and every later `gooko-server` command the same way:

```bash
useradd -m -s /bin/bash gooko
loginctl enable-linger gooko && sleep 2
runuser -l gooko -c 'export XDG_RUNTIME_DIR=/run/user/$(id -u); curl -fsSL https://github.com/yikZero/gooko/releases/latest/download/install-server.sh | sh'
```

Otherwise, as the account Gooko is to run as:

```bash
curl -fsSL https://github.com/yikZero/gooko/releases/latest/download/install-server.sh | sh
```

It ends with `Gooko server <version> is running`. The command is `~/.local/bin/gooko-server`, also when that folder is
not on the `PATH`.

- **“systemd's user services are not available here”:** the shell came from `su` or `sudo`. Sign in as that account over SSH,
  or use the `runuser` form above. In a container, see [server.md](server.md#in-a-container-or-under-another-supervisor).
- **It names a `sudo loginctl enable-linger` command:** without it Gooko stops at logout. Ask the person before you use
  `sudo`.

Now `~/.local/bin/gooko-server doctor`. Only **Model sign-ins** and **Main model** may say `FAIL`, until the person signs in.
Lines with `--` are optional tools. Mention Git and the GitHub CLI if the person writes code; install nothing unasked.

### Let their devices reach it

Ask the person to have Gooko open on the device they want to connect: a code lasts 10 minutes and works once. On another Mac
that is the [Mac app](https://github.com/yikZero/gooko/releases/latest/download/Gooko.dmg), and there **Connect to another
computer**. Then:

```bash
~/.local/bin/gooko-server pair
```

It prints 6 digits and an address. Give the person both to type in. If it lists ways to open the server instead, it only
listens on its own machine so far. Ask which one fits:

- **Tailscale or another private network** on both ends, best when the devices are not always at home. Once it is up,
  `gooko-server pair` finds its address.
- **The same home or office network:** `gooko-server listen <this machine's private address>`, then `pair` again.
- **An SSH tunnel** from the person's Mac: the message has both commands.

Never run `gooko-server listen all`, forward a port or open a firewall to the internet.

### Sign in to a model

The person does this in the app they just connected: it asks for it, and it is in **Settings → Models & providers** later.
Or in a terminal of their own on that machine: `~/.local/bin/gooko-server auth login <provider>`. You can't run that command
for them, because it needs a terminal a person types in. Never ask for a password or an API key in the chat.

If they use Pi on that machine, `gooko-server auth link-pi` makes Gooko use Pi's sign-ins. Ask first.

## 4. Finish

Run `doctor` again: nothing should say `FAIL`. After [step 3](#3-the-server), `gooko-server devices` lists the device that was
connected. Then tell the person, in a few lines:

- which computer Gooko runs on, and that it has to stay awake;
- what is still theirs to do, if anything;
- that updates are in **Settings → Updates & about**;
- where to read on: [install.md](install.md) (data, tools, removing Gooko) and [server.md](server.md).

If it does not work, look at `gooko-server service logs 100` and the two pages above. If that does not solve it, show the
person the message and `https://github.com/yikZero/gooko/issues`. Post nothing there yourself unless they ask.
