#!/bin/sh
# Installs or repairs the Gooko server on a Linux machine or a Mac, without the app (docs/server.md), as the account
# that runs this:
#   curl -fsSL https://github.com/yikZero/gooko/releases/latest/download/install-server.sh | sh
# Downloads the package for this machine, checks its SHA-256 (and on a Mac who signed it), and lets its own
# `gooko-server service install` put it in ~/.gooko/server and start it with systemd or launchd. No root. The server
# listens on this machine alone until you pair a device.
# Env: GOOKO_VERSION=v1.2.3 (another release than the latest), GOOKO_PACKAGE=<file.tar.gz> (a package already here).
set -eu

# In a function, called on the last line: a download that breaks off runs nothing.
main() {
  releases="https://github.com/yikZero/gooko/releases"
  say() { printf '%s\n' "$*" >&2; }
  fail() { say "error: $*"; exit 1; }
  need() { command -v "$1" >/dev/null 2>&1 || fail "$1 is needed; install the package $2 first"; }

  case "$(uname -s)" in
    Linux)
      os=linux
      command="gooko-server/gooko-server"
      case "$(uname -m)" in
        x86_64 | amd64) arch=x64 ;;
        aarch64 | arm64) arch=arm64 ;;
        *) fail "there is no Gooko server for $(uname -m), only for x86-64 and ARM64" ;;
      esac
      # The bundled Node needs glibc: Alpine and other musl systems cannot run it.
      if ! getconf GNU_LIBC_VERSION >/dev/null 2>&1; then
        fail "the Gooko server needs a Linux with glibc (Debian, Ubuntu, Fedora…), not musl (Alpine)"
      fi
      need sha256sum coreutils
      need flock util-linux
      sum() { sha256sum "$1"; }
      ;;
    Darwin)
      os=darwin
      arch=arm64
      command="Gooko Server.app/Contents/Resources/gooko-server"
      # Under Rosetta uname says x86_64 on Apple silicon too.
      [ "$(sysctl -n hw.optional.arm64 2>/dev/null)" = 1 ] || fail "the Gooko server needs a Mac with Apple silicon"
      [ "$(sw_vers -productVersion | cut -d. -f1)" -ge 15 ] || fail "the Gooko server needs macOS 15 or later"
      sum() { shasum -a 256 "$1"; }
      ;;
    *) fail "there is no Gooko server for $(uname -s), only for Linux and macOS" ;;
  esac
  need tar tar
  # On a Mac without Apple's command line tools, git is a stand-in that only offers to install them.
  if ! command -v git >/dev/null 2>&1 || { [ "$os" = darwin ] && ! xcode-select -p >/dev/null 2>&1; }; then
    say "note: git is not installed; Gooko runs without it, but can version nothing and add no Git project"
  fi

  # Not in /tmp: servers often mount it so that nothing in it can run.
  state="${GOOKO_HOME:-$HOME/.gooko}/server"
  (umask 077 && mkdir -p "$state")
  tmp="$(mktemp -d "$state/install.XXXXXX")"
  trap 'rm -rf "$tmp"' EXIT
  trap 'exit 130' INT TERM

  if [ -n "${GOOKO_PACKAGE:-}" ]; then
    package="$GOOKO_PACKAGE"
  else
    need curl curl
    name="gooko-server-$os-$arch.tar.gz"
    if [ -n "${GOOKO_VERSION:-}" ]; then from="$releases/download/$GOOKO_VERSION"; else from="$releases/latest/download"; fi
    package="$tmp/$name"
    say "Downloading $from/$name"
    for file in "$name" server.json; do
      curl --fail --location --proto '=https' --retry 3 --progress-bar --output "$tmp/$file" "$from/$file" || fail "couldn't download $from/$file"
    done
    # The release's feed (scripts/server-feed.mjs) names each platform's package with its SHA-256, one field to a line.
    expected="$(sed -n "/\"$os-$arch\": {/,/}/s/.*\"sha256\": \"\([0-9a-f]\{64\}\)\".*/\1/p" "$tmp/server.json")"
    [ -n "$expected" ] || fail "the release does not say what this machine's package is; try again"
    [ "$(sum "$package" | cut -d' ' -f1)" = "$expected" ] || fail "the package does not match its SHA-256; try again"
  fi
  tar -xzf "$package" -C "$tmp" --no-same-owner
  [ -x "$tmp/$command" ] || fail "$package is not a Gooko server package for this machine"
  if [ "$os" = darwin ]; then
    codesign --verify --deep --strict --test-requirement "=$SIGNER" "$tmp/Gooko Server.app" 2>/dev/null ||
      fail "the package is not signed by Gooko's developer; nothing was installed"
  fi
  "$tmp/$command" service install
}

# Who signs Gooko's releases for the Mac: Apple's Developer ID, this identifier and this team.
SIGNER='identifier "com.yikzero.gooko.server" and anchor apple generic and certificate leaf[subject.OU] = "648N996R87"'

main "$@"
