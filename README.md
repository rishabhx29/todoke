<div align="center">

<img src="app-icon.png" alt="Todoke logo" width="96">

# Todoke 届け

**Files that arrive.** Free, open-source, cross-platform file sharing between
your devices — at local-network speed, verified end-to-end, with a BLAKE3
receipt for every transfer. No cloud, no accounts, no size limits.

[![CI](https://github.com/rishabhx29/todoke/actions/workflows/ci.yml/badge.svg)](https://github.com/rishabhx29/todoke/actions/workflows/ci.yml)
[![License: MIT OR Apache-2.0](https://img.shields.io/badge/license-MIT%20OR%20Apache--2.0-blue.svg)](LICENSE-MIT)
[![Website](https://img.shields.io/badge/website-todoke--beryl.vercel.app-ff5a2d.svg)](https://todoke-beryl.vercel.app)
[![Platforms](https://img.shields.io/badge/platforms-Windows%20%7C%20macOS%20%7C%20Linux-lightgrey.svg)](#status)

[Website](https://todoke-beryl.vercel.app) ·
[Download](https://github.com/rishabhx29/todoke/releases) ·
[Bugs & roadmap](https://github.com/rishabhx29/todoke/issues)

</div>

![Todoke Send screen](website/img/gui-send.png)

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
> Installers ship with the first tagged release — pushing a `v*` tag runs the
> [release workflow](.github/workflows/release.yml) and attaches bundles for
> Windows, macOS (universal), and Linux to a draft GitHub release. Until then,
> build from source as above. Binaries are unsigned for now; signing is a
> pending owner decision.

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

## Status

| Track | State |
|---|---|
| Transfer engine (`todoke-core`) | v1 complete — 72 tests green on Windows and Linux, cross-OS container-verified |
| CLI (`todoke-cli`) | Done — `serve` / `send` / `devices` / `bench` |
| Desktop GUI (Tauri 2 + Svelte 5) | Done — tray, autostart, persisted receive settings, manual peers |
| Website | Live at [todoke-beryl.vercel.app](https://todoke-beryl.vercel.app) |
| Installers + auto-update | Release workflow ready (tag-triggered); signing pending |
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
