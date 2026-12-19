<div align="center">

<img src="app-icon.png" alt="Todoke logo — two squares, one step" width="128">

# Todoke 届け

**Files that arrive.** Free, open-source, cross-platform file sharing between
your devices — at local-network speed, verified end-to-end, with a BLAKE3
receipt for every transfer. No cloud, no accounts, no size limits.

[![CI](https://github.com/rishabhx29/todoke/actions/workflows/ci.yml/badge.svg)](https://github.com/rishabhx29/todoke/actions/workflows/ci.yml)
[![License: MIT OR Apache-2.0](https://img.shields.io/badge/license-MIT%20OR%20Apache--2.0-blue.svg)](LICENSE-MIT)
[![Website](https://img.shields.io/badge/website-todokeweb.vercel.app-ff5a2d.svg)](https://todokeweb.vercel.app)
[![Release](https://img.shields.io/github/v/release/rishabhx29/todoke?color=ff5a2d)](https://github.com/rishabhx29/todoke/releases)
[![Platforms](https://img.shields.io/badge/platforms-Windows%20%7C%20macOS%20%7C%20Linux-lightgrey.svg)](#install)

**[Download for Windows](https://github.com/rishabhx29/todoke/releases/latest/download/Todoke_x64-setup.exe)** ·
**[macOS](https://github.com/rishabhx29/todoke/releases/latest/download/Todoke_universal.dmg)** ·
**[Linux](https://github.com/rishabhx29/todoke/releases/latest/download/Todoke_amd64.AppImage)** ·
[Website](https://todokeweb.vercel.app) ·
[All releases](https://github.com/rishabhx29/todoke/releases) ·
[Bugs & roadmap](https://github.com/rishabhx29/todoke/issues)

</div>

[![Todoke — Files that arrive.](website/img/og.png)](https://todokeweb.vercel.app)

> Todoke (届け, "it arrives") is the rename of the project formerly prototyped
> as Dasho. Send anything — files, folders, videos, a whole drive — and get
> proof of what arrived, not a promise that it did.

## Features

- **Fast on your LAN** — parallel QUIC streams sized to the receiver, so a
  transfer saturates your gigabit link instead of crawling one stream at a
  time.
- **Resume everything** — transfers reconcile from disk, so killing one
  mid-flight (sleep, network switch, closed lid) and rerunning sends only
  what's missing. A transfer is never "failed", just unfinished.
- **Verified arrival** — content-defined chunking (fastcdc) with a BLAKE3
  hash per chunk and a signed receipt per file.
- **No accounts, no cloud, no server** — Ed25519 device identities with TOFU
  pinning; the fingerprint is short enough to read over a phone call.
- **Discovery that degrades gracefully** — mDNS finds devices automatically;
  on campus/public Wi-Fi that silences it, **Add by address** saves a peer by
  IP, fingerprint, and certificate for every future transfer.
- **Desktop app that stays out of the way** — system tray, start-at-login,
  arrival notifications, and persisted receive settings.

## Install

Download the installer for this computer, then open Todoke on both machines.
There is no account and no pairing ceremony.

| Platform | Download |
|---|---|
| Windows 10/11 x64 | [`Todoke_x64-setup.exe`](https://github.com/rishabhx29/todoke/releases/latest/download/Todoke_x64-setup.exe) |
| macOS (Apple silicon and Intel) | [`Todoke_universal.dmg`](https://github.com/rishabhx29/todoke/releases/latest/download/Todoke_universal.dmg) |
| Linux AppImage | [`Todoke_amd64.AppImage`](https://github.com/rishabhx29/todoke/releases/latest/download/Todoke_amd64.AppImage) |
| Debian / Ubuntu | [`Todoke_amd64.deb`](https://github.com/rishabhx29/todoke/releases/latest/download/Todoke_amd64.deb) |

1. **Windows:** run `Todoke_x64-setup.exe`. It installs for the current user, so Windows does not ask for an administrator. The installer is not code-signed yet. If SmartScreen asks, choose **More info**, then **Run anyway**. If Windows Firewall asks, allow Todoke on private networks.
2. **macOS:** open the `.dmg` and drag Todoke into Applications. The build is not notarized yet. First launch: right-click Todoke, choose **Open**, then **Open** again. Allow Local Network if macOS asks.
3. **Linux:** `chmod +x Todoke_amd64.AppImage && ./Todoke_amd64.AppImage`, or `sudo apt install ./Todoke_amd64.deb`.
4. Todoke starts receiving as soon as it opens. Install it on a second device on the same Wi-Fi, wait until that device appears, then send.
5. If the list stays empty, use **Add by address** with the listen address, fingerprint, and certificate from the other machine.

**Checksums:** each release carries `SHA256SUMS.txt` and `Todoke_x64-setup.exe.sha256`. On Windows, verify with `Get-FileHash Todoke_x64-setup.exe -Algorithm SHA256`.

**Uninstall:** Windows Settings → Apps → Todoke. macOS: drag Todoke out of Applications. Linux: delete the AppImage, or `sudo apt remove todoke`. Identity and settings live in the OS app-data dir (`%APPDATA%\todoke` on Windows).

## Quick start

### CLI (from source)

Requires Rust 1.85+.

```sh
# Terminal 1 — receive into ./incoming
cargo run -p todoke-cli -- serve --target ./incoming

# Terminal 2 — see who's around, then send
cargo run -p todoke-cli -- devices
cargo run -p todoke-cli -- send ~/video.mp4 --to studio-laptop
```

A transfer, start to finish:

```console
$ todoke devices
NAME                   FINGERPRINT  ADDR
studio-laptop          DF20…90A      192.168.1.42

$ todoke send ~/video.mp4 --to studio-laptop
✓ 1 file(s), 330 MiB verified end-to-end → studio-laptop

# on the receiving side
✓ received 1 file(s), 330 MiB — verified intact
```

### Desktop app (dev build)

Requires Rust 1.85+ and Node 18+.

```sh
cd ui && npm install
npm run tauri -- dev
```

```sh
# Production bundles (NSIS / dmg / AppImage + .deb)
npm run tauri -- build
```

> [!NOTE]
> Most people should use the [installers](#install) above. This section is for
> working on the app itself. Pushing a `v*` tag runs the
> [release workflow](.github/workflows/release.yml) and publishes Windows,
> macOS (universal), and Linux bundles. Binaries are unsigned for now.

## CLI usage

| Command | What it does |
|---|---|
| `todoke serve` | Receive mode: accept transfers into `--target` (flags: `--name`, `--parallelism`, `--json`) |
| `todoke send <paths…>` | Send files/directories to `--to <device name or fingerprint>`, or direct mode with `--addr ip:port --fingerprint … --cert-b64 …` |
| `todoke devices` | List devices discovered on the LAN (`--json` for machine-readable output) |
| `todoke bench` | Run benchmark scenarios (`--scenario big-file\|many-small\|resume\|copy-baseline`, `--output report.json`) |

All commands support `--json` where scripting matters, and exit codes are
`0` success · `1` runtime failure · `2` usage error · `130` cancelled.

> [!TIP]
> Windows Firewall blocks mDNS from unsigned binaries on real interfaces.
> For same-machine testing, serve with `--advertise-ip 127.0.0.1`; on a real
> network where discovery stays silent, use direct mode (`--addr`) or the
> GUI's Add-by-address.

## How it works

```mermaid
flowchart LR
    subgraph Sender
        A[Files & folders] --> B[fastcdc chunks<br/>+ BLAKE3]
        B --> C[QUIC streams<br/>× receiver's Accept]
    end
    subgraph Receiver
        C --> D[staging<br/>reconcile-from-disk]
        D --> E[verify per chunk]
        E --> F[finalize + receipt]
    end
    G[mDNS discovery] -.found.-> A
    H[Ed25519 identity<br/>TOFU pinning] -.trust.-> C
```

1. **Parallel stream striping** — the sender uses as many QUIC streams as the
   receiver's `Accept` allows; one stream is how other tools crawl on Wi-Fi.
2. **fastcdc + BLAKE3** — content-defined chunks are verified individually,
   resumed individually, and summed into a per-file receipt.
3. **Reconcile-from-disk resume** — received chunks live in staging and
   survive restarts on both sides; there is no state file to corrupt, the
   disk is the state.
4. **QUIC (quinn) + mDNS (mdns-sd)** — encrypted by construction (TLS 1.3),
   connection migration when networks change, and no central server in v1.

Design rationale and the full decision log live in
[docs/decisions.md](docs/decisions.md).

## Measured, not promised

Every number is reproducible with the shipped harness
(`todoke bench`), which emits scenario, fixture, and environment metadata
as JSON:

| Scenario | Result |
|---|---|
| Big file (256 MB, 4 parallel streams, loopback) | **108 MB/s** — the gigabit wire ceiling is 112 |
| Many small files (2,000 × 2 KiB) | **2.8 s** — at the OS copy floor |
| Resume after mid-flight kill | **100% of staged bytes skipped** on rerun |

## The mark

<div align="center">
<img src="app-icon.png" alt="Two squares, one step" width="72"><br>
<b>Two squares, one step.</b> A paper square, and the same square again in
coral, down and to the right — the file left one place and landed in the next.
</div>

The same artwork ships in the app icon, the tray, the sidebar, the website
nav, and the favicon. Regenerate it (and the whole icon set) with:

```sh
node tools/gen-logo.mjs                          # writes app-icon.png (1024 master)
cd ui && npx tauri icon ../app-icon.png          # regenerates src-tauri/icons/*
cd ../website && node tools/gen-icons.mjs        # favicon + apple-touch PNGs
```

## Status

| Track | State |
|---|---|
| Transfer engine (`todoke-core`) | v1 complete — 72 tests green on Windows and Linux, cross-OS container-verified |
| CLI (`todoke-cli`) | Done — `serve` / `send` / `devices` / `bench` |
| Desktop GUI (Tauri 2 + Svelte 5) | Done — tray, autostart, persisted receive settings, manual peers |
| Website | Live at [todokeweb.vercel.app](https://todokeweb.vercel.app) |
| Brand | Two-square mark — one master (`tools/gen-logo.mjs`) for app, tray, sidebar, site, favicon |
| Installers + auto-update | v0.1.0 installers on [GitHub Releases](https://github.com/rishabhx29/todoke/releases); signing pending |
| Cross-network relay, web receiver, mobile | Roadmap (v1.x) |

## Project layout

```
todoke-core/   transfer engine: QUIC transport, discovery, identity, manifest, receipts
todoke-cli/    the `todoke` command-line harness (serve / send / devices / bench)
src-tauri/     desktop app backend (Tauri 2): commands, tray, prefs, autostart
ui/            Svelte 5 + TypeScript frontend (Devices / Send / Receive / Settings)
website/       zero-build static landing page (HTML/CSS/vanilla JS, self-hosted fonts)
docs/          decision record, two-device test runbook, agent docs
tools/         logo/icon generation and repo utilities
```

## Development

Prerequisites: Rust 1.85+ (edition 2024), Node 18+. On Linux the Tauri shell
also needs the webkit2gtk stack — see the dependency list in
[ci.yml](.github/workflows/ci.yml).

```sh
cargo test --workspace                                        # 72 tests
cargo fmt --all --check
cargo clippy --workspace --all-targets -- -D warnings

cd ui && npm install && npm run check && npm run build        # svelte-check + build

cd website && node check.mjs                                  # serve + validate the site
```

CI runs fmt, clippy (warnings denied), and the test suite on Ubuntu, macOS,
and Windows for every push to `main` and every pull request.

## Stack

- **Engine:** Rust — quinn (QUIC), mdns-sd, fastcdc + BLAKE3, ed25519
- **App:** Tauri 2 + Svelte 5 + TypeScript
- **Site:** static HTML/CSS/JS, GSAP + Lenis + Three.js from `website/vendor/`, deployed on Vercel
- **Distribution:** GitHub Actions (CI matrix + tauri-action release bundles)

Repo conventions (issue tracker, triage labels, domain docs) live in
[AGENTS.md](AGENTS.md) and `docs/agents/`.

<div align="center">

<img src="app-icon.png" alt="" width="48">

**Files that arrive.** — Todoke 届け

</div>
