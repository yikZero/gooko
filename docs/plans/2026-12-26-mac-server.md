# The server on its own, on a Mac

> No issue · Status: in progress (P1, P2 and P4 done)

## Background

A Mac that only serves (no window open on it, used from another Mac and an iPhone) has two ways to get a server today:

| Way | What is missing |
|---|---|
| The app installs its copy (`~/.gooko/server/Gooko Server.app`) | The server runs without the app, but its updates come only from a newer app on the same Mac. Delete the app, or never open it, and the server stays at its version |
| A git checkout (`scripts/launchd.sh`) | Needs Git, Node and pnpm; meant for development |

Linux has what is wanted: one line installs it, `gooko-server` runs it, and any paired device updates it
(`docs/server.md`). `scripts/install-server.sh` refuses a Mac.

The missing part is small, because the program is already there:

- `Gooko.app/Contents/Helpers/Gooko Server.app` is a whole server: launcher, Node, server tree, `rg`, `fd`, and the
  helper for Reminders, Calendar and Shortcuts. `Contents/Resources` has the layout of the Linux package (`node`,
  `server/`, `bin/`), so `scripts/gooko-server.sh` fits it as it is.
- Tried on the 0.6.1 build: copied out of the notarized app, the helper takes a ticket of its own (`stapler staple`
  worked without another upload to Apple), `spctl` accepts it as Notarized Developer ID, and its signature is still
  valid after `tar` and back. 159 MB, 58 MB packed.
- `src/update/copies.ts` (swap, boot test, way back) is shared by the app's copy and the Linux package.

## How others do it

| Product | On a Mac | Taken from it |
|---|---|---|
| OpenClaw | App and command line can each install the same LaunchAgent; the app leaves a service it does not own alone and never puts an older one over a newer one ([docs](https://docs.openclaw.ai/platforms/mac/bundled-gateway)) | One service, two doors, the newer version wins |
| Tailscale | Three variants with different abilities; two on one Mac break each other, and changing needs a reboot ([docs](https://tailscale.com/docs/concepts/macos-variants)) | What to avoid: a second kind of server |
| mise | Loads a LaunchAgent into `user/<uid>` when nobody is signed in, and warns that launchd may not start it after a reboot ([PR](https://github.com/jdx/mise/pull/16236)) | Possible, not reliable: D6 |
| Kosmos | macOS "App Management" refused an update of an app bundle that had been run, asked by a bare `node` ([issue](https://github.com/joshualeestone/kosmos/issues/10082)) | The largest risk here: P0 |

## Goals and non-goals

- One line in Terminal, or over SSH, sets up the server on a Mac that has no Gooko app.
- Such a server updates itself from a release: from any paired device, or with `gooko-server update`.
- Someone who installed with the app may delete the app and still get updates.
- What needs a Mac keeps working: Reminders, Calendar, Shortcuts, Keychain, computer control.
- Not here: Intel Macs (nothing is built for them), a `.pkg`, a Homebrew cask (can point at the same package later), a
  menu bar app, updates nobody asked for (Linux has none either), and running before anyone signs in (D6).

## Decisions

| # | Decision | Why / what was given up |
|---|---|---|
| D1 | One kind of server on a Mac: the same bundle, folder and LaunchAgent, whether the app or the command installed it | A second kind would need rules for both on one Mac, a way to move between them, and permissions asked twice (macOS keeps them by bundle and signer) |
| D2 | The release's Mac package is the helper taken out of the notarized app, stapled and packed, not a build of its own | The same bytes as in the app, so there is nothing new to test or sign |
| D3 | An update comes from the app on that Mac when it carries a newer server than the one running, otherwise from the release feed | With the app nothing changes and nothing is downloaded twice; without it, or with an old one, the feed takes over. Decided at each check from what is there, so no setting and no migration |
| D4 | A downloaded package must match the feed's SHA-256 **and** the installed copy's signing requirement. The installer, with nothing to compare against, checks for our signing team | Stricter than Linux, at no cost: `src/update/app-source.ts` has the check |
| D5 | `gooko-server` is the command on a Mac too, linked at `~/.local/bin/gooko-server`, also for a server the app installed | People who used the app have no command today: the docs say `node src/cli.ts`, which needs a checkout |
| D6 | It runs in the desktop session (`gui/<uid>`) only. With nobody signed in, the install stops and says what to do | Keychain, Reminders and computer control need that session. A root daemon would lose all three |
| D7 | The app installs through the same command, in its own phase | Otherwise two programs write the same plist and drift apart. It can wait for a later release |
| D8 | A checkout's service stays the developer's: install, update and removal refuse it | As today (I7 of `docs/guardrails/electron-and-updater.md`) |
| D9 | Changes decision 6 of `docs/architecture.md` (agreed 2026-12-26): a Mac with a public address opens to the network like a Linux server, only on a mesh VPN address or one that is named | Pairing on a Mac opens every address today. That is right at home and wrong on a rented Mac, which this feature makes likely |

## Approach

### Package and feed

- `apps/desktop/scripts/package.mjs` puts `scripts/gooko-server.sh` in the helper's `Contents/Resources/gooko-server`,
  before signing.
- `scripts/desktop-publish.mjs`, once the app is stapled: copy the helper out, staple it, pack it as
  `gooko-server-darwin-arm64.tar.gz` with its `.sha256`. `scripts/server-feed.mjs` adds `darwin-arm64` to
  `server.json`. A server from before this reads the longer feed without trouble (`files` is a map by platform).

### Install

- `scripts/install-server.sh` takes Apple silicon with macOS 15 or later: `shasum` for `sha256sum`, no `flock`, the
  signature check of D4, then the package's own `gooko-server service install`.
- A launchd twin of `src/standalone/systemd.ts` with the same four actions (install, uninstall, restart, status), so
  `src/standalone/cli.ts` only picks one by platform. The plist text moves out of
  `apps/desktop/electron/server-install.ts` into a module both use: same label, `ExitTimeOut`, `ThrottleInterval`.
- Refused with a sentence that says what to do: a checkout's service, an older release over a newer one, an update that
  is running, `root`, nobody signed in at the Mac.
- At the end it says how to sign in to a model and pair, and, when automatic login is off or FileVault is on, that the
  server waits after a restart until someone signs in.

### Update

- `src/update/standalone-source.ts` gets the layout of a Mac copy beside the Linux one, and D4's check after the
  checksum. Download, boot test, wait for idle, backup, swap and rollback stay as they are.
- One function decides D3 and is used by the check, the button and the command. The check also says where the release
  comes from (an optional field; the protocol version stays).
- **Settings → Updates & about**: from another device the row reads `v0.7.0 → v0.7.1` with **Update**, without "included
  in the Gooko app on …" when it comes from the feed. On the server's own Mac the row stays hidden while the app keeps
  the server in step.

### Both on one Mac

| Situation | What happens |
|---|---|
| Command first, app later | The app finds the service, connects to it, and from then on brings updates with its own |
| App first, app deleted later | The next check finds no app and asks the feed |
| The app is older than the server | Never installed over it; `compareReleases` refuses, as now |
| Both update at the same moment | The update lock lets one run; the other finds nothing newer |
| Install or removal during an update | Refused by the same lock |

### When it fails

| Failure | Result |
|---|---|
| Download breaks off, wrong checksum or signer | Nothing touched, the reason is in Settings |
| The new release does not start | The copy and the database from before are put back, as now |
| macOS refuses to change the bundle | Must fail before the server is stopped, and name the setting. P0 finds out when it happens |

## Phases

- [x] **P0: the unknowns**, in a macOS 27.3 virtual machine (see "What P0 found").
- [x] **P1: package, feed, installer, launchd service.** The one-line install works.
- [x] **P2: updates from the feed** and the row in Settings. The app can be deleted.
- [ ] **P3: the app installs through the command.** So far both share the plist, the check whose service it is and the
  `gooko-server` link (`src/standalone/launch-agent.ts`, `src/standalone/command-link.ts`); the steps are still written
  twice.
- [x] **P4: docs** (`docs/server.md`, `docs/install.md`, `docs/update.md`, the guardrail page).

P1 and P2 ship together: an installed server that cannot update would be left behind. P3 may follow later.

The first release with P2 has to reach existing app users through their app once; only then may the app go.

## What P0 found

- **App Management is no obstacle.** With a bundle that had run (`com.apple.macl` set), Terminal and a bare `/bin/bash`
  were refused a write inside it. Renaming and deleting it was allowed from SSH, Terminal, launchd and the server's own
  launcher, and that is all an update does.
- **Notarization is not asked for** when the package came with `curl` and `tar`: a test build Apple had never seen started
  under launchd. So a first start needs no network; the ticket is for a package someone downloads with a browser.
- **After a restart** with automatic login the server starts by itself. Without it nothing runs, and `gooko-server`
  says that nobody is signed in. FileVault was not tried: Apple documents that it rules automatic login out.
- **A Mac without Homebrew made a certificate Apple's own network code refuses**, so an iPhone could not have connected.
  Fixed apart from this plan (#166).

## What the docs must say

- **After a power cut** the server starts when someone is signed in. Without a person there: automatic login on,
  FileVault off ([Apple](https://support.apple.com/en-us/102316)). That trades disk encryption for starting alone.
- **Computer control** needs more than the server: Accessibility and Screen Recording clicked once on that Mac's screen
  (Screen Sharing works), an unlocked desktop, and a display or an HDMI dummy plug. An account without administrator
  rights cannot put CuaDriver into `/Applications`.
- **Over SSH** the login keychain cannot be read: `gooko-server vault` has to run in Terminal on that Mac.

## Verification

- Unit tests, with `launchctl` and `codesign` faked as `test/standalone-service.test.ts` does for systemd: a checkout's
  plist is refused; an older release is refused; nobody signed in is said; D3 for no app, newer app, older app; a package
  by another signer is refused before anything is swapped.
- `apps/desktop/scripts/app-smoke.mjs` also unpacks the archive and starts it on an empty home.
- Live, in the virtual machine: install over SSH and in Terminal, pair a phone, update, an update that fails and goes
  back, restart, remove. Then: app first, delete it, update from the feed; command first, app later.
- Not in a virtual machine: computer control with a real display.
